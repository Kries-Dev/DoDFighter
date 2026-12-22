// DoD Fighter relay: lets 2-8 OpenLF2 players (DoD mod) play one networked game.
//
// Everyone, the host included, connects OUT to this program (TCP, default port 12345),
// so nobody needs port forwarding except the machine that runs the relay.
//
// One room per relay. The first player to connect as "host" leads the room; the
// others join. The host presses Start in the lobby; from then on the relay gathers
// every player's input for each frame and sends the combined frame to everyone
// (lockstep). Players who connect after Start are turned away until the game ends.
//
// Message framing (both directions): type (1 byte) + length (2 bytes, big endian) + payload.
//
//	client -> relay   'H' hello : fields role ("host"/"join"), profile, name1..name4
//	                  'S' start : random table (host only), then delay byte
//	                  'I' input : frame (4 bytes BE) + player packet (9 bytes)
//	relay -> client   'L' lobby : count, then one name field per player
//	                  'G' go    : count, your index, delay, random table field, then 4 name fields per player
//	                  'F' frame : frame (4 bytes BE) + count x player packet
//	                  'E' error : text (the relay closes the connection after it)
//
// A field is a 2-byte big-endian length followed by its bytes.
package main

import (
	"bufio"
	"encoding/binary"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"os"
	"strings"
	"sync"
	"time"
)

const (
	maxPlayers   = 8
	packetSize   = 9
	maxMessage   = 8192
	maxAheadFrms = 600 // how far one player may run ahead of the slowest (inputs held in memory)
)

type player struct {
	conn    net.Conn
	out     chan []byte
	host    bool
	profile string
	names   [4]string
	index   int
	gone    chan struct{}
	once    sync.Once
}

func (p *player) send(msg []byte) {
	select {
	case p.out <- msg:
	case <-p.gone:
	default:
		// a player whose connection cannot keep up is dropped rather than stalling everyone
		p.close()
	}
}

func (p *player) close() {
	p.once.Do(func() {
		close(p.gone)
		p.conn.Close()
	})
}

type room struct {
	mu      sync.Mutex
	players []*player
	started bool
	frames  map[uint32][][]byte
}

var verbose bool

func message(kind byte, payload []byte) []byte {
	m := make([]byte, 3+len(payload))
	m[0] = kind
	binary.BigEndian.PutUint16(m[1:3], uint16(len(payload)))
	copy(m[3:], payload)
	return m
}

func field(b []byte) []byte {
	out := make([]byte, 2+len(b))
	binary.BigEndian.PutUint16(out, uint16(len(b)))
	copy(out[2:], b)
	return out
}

func fields(payload []byte) ([][]byte, error) {
	var out [][]byte
	for len(payload) > 0 {
		if len(payload) < 2 {
			return nil, fmt.Errorf("bad field")
		}
		n := int(binary.BigEndian.Uint16(payload))
		if len(payload) < 2+n {
			return nil, fmt.Errorf("bad field length")
		}
		out = append(out, payload[2:2+n])
		payload = payload[2+n:]
	}
	return out, nil
}

func errorMsg(text string) []byte { return message('E', []byte(text)) }

func shownName(p *player) string {
	for _, n := range p.names {
		if n != "" {
			return n
		}
	}
	return "player"
}

// lobby sends everyone the current list of names (host first). Caller holds the lock.
func (r *room) lobby() {
	payload := []byte{byte(len(r.players))}
	for _, p := range r.players {
		payload = append(payload, field([]byte(shownName(p)))...)
	}
	msg := message('L', payload)
	for _, p := range r.players {
		p.send(msg)
	}
}

// reset ends a game (or lobby): everyone still connected is told why and dropped.
// Caller holds the lock.
func (r *room) reset(reason string) {
	for _, p := range r.players {
		p.send(errorMsg(reason))
		go func(p *player) { time.Sleep(500 * time.Millisecond); p.close() }(p)
	}
	r.players = nil
	r.started = false
	r.frames = nil
	log.Printf("room reset: %s", reason)
}

func (r *room) join(p *player) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.started {
		return "A game is already running on this relay. Wait until it ends."
	}
	if len(r.players) >= maxPlayers {
		return "The room is full (8 players)."
	}
	if p.host {
		for _, q := range r.players {
			if q.host {
				return "Someone is already hosting on this relay. Choose Join instead."
			}
		}
	}
	if len(r.players) > 0 && r.players[0].profile != p.profile {
		return "Your game differs from the others' (version, scripts or mod). Everyone needs the same DoD Fighter package."
	}
	if p.host {
		// the host leads the list: index 0
		r.players = append([]*player{p}, r.players...)
	} else {
		r.players = append(r.players, p)
	}
	log.Printf("%s joined (%s), %d in the room", shownName(p), map[bool]string{true: "host", false: "player"}[p.host], len(r.players))
	r.lobby()
	return ""
}

func (r *room) leave(p *player) {
	r.mu.Lock()
	defer r.mu.Unlock()
	at := -1
	for i, q := range r.players {
		if q == p {
			at = i
		}
	}
	if at < 0 {
		return
	}
	if r.started {
		r.players = append(r.players[:at], r.players[at+1:]...)
		r.reset(shownName(p) + " left the game")
		return
	}
	r.players = append(r.players[:at], r.players[at+1:]...)
	log.Printf("%s left the lobby, %d in the room", shownName(p), len(r.players))
	if p.host {
		r.reset("The host left")
		return
	}
	r.lobby()
}

func (r *room) start(p *player, payload []byte) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	if !p.host {
		return "Only the host can start"
	}
	if r.started {
		return ""
	}
	if len(r.players) < 2 {
		return "" // the client shows Start only with 2+ players; ignore
	}
	f, err := fields(payload)
	if err != nil || len(f) != 2 || len(f[1]) != 1 {
		return "Bad start message"
	}
	table, delay := f[0], f[1][0]
	r.started = true
	r.frames = map[uint32][][]byte{}
	n := len(r.players)
	for i, q := range r.players {
		q.index = i
		go_ := []byte{byte(n), byte(i), delay}
		go_ = append(go_, field(table)...)
		for _, o := range r.players {
			for _, name := range o.names {
				go_ = append(go_, field([]byte(name))...)
			}
		}
		q.send(message('G', go_))
	}
	log.Printf("game started with %d players, input delay %d frames", n, delay)
	return ""
}

func (r *room) input(p *player, payload []byte) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	if !r.started {
		return "" // a late input after a reset: ignore
	}
	if len(payload) != 4+packetSize {
		return "Bad input message"
	}
	frame := binary.BigEndian.Uint32(payload)
	slots := r.frames[frame]
	if slots == nil {
		if len(r.frames) > maxAheadFrms {
			return "Too far ahead of the other players"
		}
		slots = make([][]byte, len(r.players))
		r.frames[frame] = slots
	}
	if p.index >= len(slots) || slots[p.index] != nil {
		return "Duplicate input"
	}
	slots[p.index] = append([]byte(nil), payload[4:]...)
	for _, s := range slots {
		if s == nil {
			return ""
		}
	}
	out := make([]byte, 4, 4+len(slots)*packetSize)
	binary.BigEndian.PutUint32(out, frame)
	for _, s := range slots {
		out = append(out, s...)
	}
	msg := message('F', out)
	for _, q := range r.players {
		q.send(msg)
	}
	delete(r.frames, frame)
	return ""
}

func readMessage(rd *bufio.Reader) (byte, []byte, error) {
	var head [3]byte
	if _, err := io.ReadFull(rd, head[:]); err != nil {
		return 0, nil, err
	}
	n := int(binary.BigEndian.Uint16(head[1:]))
	if n > maxMessage {
		return 0, nil, fmt.Errorf("message too large")
	}
	payload := make([]byte, n)
	if _, err := io.ReadFull(rd, payload); err != nil {
		return 0, nil, err
	}
	return head[0], payload, nil
}

func serve(r *room, conn net.Conn) {
	if tcp, ok := conn.(*net.TCPConn); ok {
		tcp.SetNoDelay(true)
	}
	p := &player{conn: conn, out: make(chan []byte, 1024), gone: make(chan struct{})}
	defer p.close()
	go func() {
		w := bufio.NewWriter(conn)
		for {
			select {
			case msg := <-p.out:
				w.Write(msg)
				// gather whatever else is queued, then flush once
				for more := true; more; {
					select {
					case m := <-p.out:
						w.Write(m)
					default:
						more = false
					}
				}
				if w.Flush() != nil {
					p.close()
					return
				}
			case <-p.gone:
				return
			}
		}
	}()
	rd := bufio.NewReader(conn)
	conn.SetReadDeadline(time.Now().Add(30 * time.Second))
	kind, payload, err := readMessage(rd)
	if err != nil || kind != 'H' {
		return
	}
	f, err := fields(payload)
	if err != nil || len(f) != 6 {
		p.send(errorMsg("Not a DoD Fighter client (update your game)"))
		time.Sleep(300 * time.Millisecond)
		return
	}
	p.host = string(f[0]) == "host"
	p.profile = string(f[1])
	for i := 0; i < 4; i++ {
		p.names[i] = string(f[2+i])
	}
	if problem := r.join(p); problem != "" {
		p.send(errorMsg(problem))
		time.Sleep(300 * time.Millisecond)
		return
	}
	defer r.leave(p)
	for {
		// a lobby may wait long for the last friend (TCP keepalive drops dead PCs sooner)
		conn.SetReadDeadline(time.Now().Add(3 * time.Hour))
		kind, payload, err := readMessage(rd)
		if err != nil {
			if verbose {
				log.Printf("%s: %v", shownName(p), err)
			}
			return
		}
		var problem string
		switch kind {
		case 'S':
			problem = r.start(p, payload)
		case 'I':
			problem = r.input(p, payload)
		default:
			problem = "Unknown message"
		}
		if problem != "" {
			log.Printf("%s: %s", shownName(p), problem)
			p.send(errorMsg(problem))
			time.Sleep(300 * time.Millisecond)
			return
		}
	}
}

func addresses() []string {
	var out []string
	ifaces, _ := net.Interfaces()
	for _, iface := range ifaces {
		addrs, _ := iface.Addrs()
		for _, a := range addrs {
			ipnet, ok := a.(*net.IPNet)
			if !ok || ipnet.IP.To4() == nil || ipnet.IP.IsLoopback() {
				continue
			}
			label := ""
			ip := ipnet.IP.To4()
			if ip[0] == 100 && ip[1] >= 64 && ip[1] < 128 {
				label = "   <- Tailscale: give THIS one to your friends"
			} else if ip[0] == 26 {
				label = "   <- Radmin VPN"
			}
			out = append(out, fmt.Sprintf("  %s  (%s)%s", ip, iface.Name, label))
		}
	}
	return out
}

func main() {
	port := flag.Int("port", 12345, "TCP port to listen on")
	flag.BoolVar(&verbose, "v", false, "log more")
	flag.Parse()
	ln, err := net.Listen("tcp4", fmt.Sprintf("0.0.0.0:%d", *port))
	if err != nil {
		fmt.Fprintf(os.Stderr, "Cannot listen on port %d: %v\n(Is another relay or OpenLF2 host already running?)\n", *port, err)
		fmt.Fprintln(os.Stderr, "Press Enter to close.")
		fmt.Scanln()
		os.Exit(1)
	}
	fmt.Println("DoD Fighter relay is running. Keep this window open while you play.")
	fmt.Printf("Port: %d\n\n", *port)
	fmt.Println("In the game: Network Game -> Host -> address 127.0.0.1 (this PC).")
	fmt.Println("Your friends: Network Game -> Join -> one of these addresses:")
	fmt.Println(strings.Join(addresses(), "\n"))
	fmt.Println()
	r := &room{}
	for {
		conn, err := ln.Accept()
		if err != nil {
			log.Printf("accept: %v", err)
			time.Sleep(100 * time.Millisecond)
			continue
		}
		go serve(r, conn)
	}
}
