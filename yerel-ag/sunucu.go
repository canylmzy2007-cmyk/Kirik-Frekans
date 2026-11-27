// Kırık Frekans, iki kişilik isteğe bağlı yerel ağ odası. Standart Go ile derlenir.
package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

func token() string {
	b := make([]byte, 12)
	if _, e := rand.Read(b); e != nil {
		panic(e)
	}
	return hex.EncodeToString(b)
}

type room struct {
	mu                  sync.Mutex
	pin, host, guest    string
	hostTime, guestTime time.Time
	state, input        json.RawMessage
}

func (a *room) api(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" || r.Header.Get("X-Oda") != a.pin {
		http.Error(w, "Oda kapalı", 403)
		return
	}
	if origin := r.Header.Get("Origin"); origin != "" {
		u, e := url.Parse(origin)
		if e != nil || u.Host != r.Host {
			http.Error(w, "Geçersiz kaynak", 403)
			return
		}
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if time.Since(a.guestTime) > 12*time.Second {
		a.guest = ""
		a.input = nil
	}
	if time.Since(a.hostTime) > 18*time.Second {
		a.host = ""
		a.state = nil
	}
	key := r.Header.Get("X-Oyuncu")
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	enc := json.NewEncoder(w)
	switch r.URL.Path {
	case "/oda/katil":
		addr, _, _ := net.SplitHostPort(r.RemoteAddr)
		ip := net.ParseIP(addr)
		if a.host == "" && ip != nil && ip.IsLoopback() {
			a.host = token()
			a.hostTime = time.Now()
			a.guest = ""
			a.input = nil
			a.state = nil
			enc.Encode(map[string]string{"role": "host", "key": a.host})
			return
		}
		if a.host == "" {
			http.Error(w, "Önce ev sahibi odaya girmeli", 409)
			return
		}
		if a.guest != "" {
			http.Error(w, "Oda dolu", 409)
			return
		}
		a.guest = token()
		a.guestTime = time.Now()
		enc.Encode(map[string]string{"role": "guest", "key": a.guest})
	case "/oda/durum":
		if key == "" || key != a.host {
			http.Error(w, "Oda anahtarı", 403)
			return
		}
		var raw json.RawMessage
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 75*1024)).Decode(&raw) != nil {
			http.Error(w, "Durum", 400)
			return
		}
		a.hostTime = time.Now()
		a.state = raw
		enc.Encode(struct {
			Guest string          `json:"guest"`
			Input json.RawMessage `json:"input"`
		}{a.guest, a.input})
	case "/oda/girdi":
		if key == "" || key != a.guest {
			http.Error(w, "Oda anahtarı", 403)
			return
		}
		// Decode controls into fixed types. Game state and hit detection belong to the host.
		type controls struct {
			F      float64 `json:"f"`
			S      float64 `json:"s"`
			Fire   bool    `json:"fire"`
			Aim    bool    `json:"aim"`
			Run    bool    `json:"run"`
			Jump   bool    `json:"jump"`
			Crouch bool    `json:"crouch"`
		}
		var input struct {
			Epoch    uint64              `json:"epoch"`
			Controls controls            `json:"controls"`
			Yaw      float64             `json:"yaw"`
			Pitch    float64             `json:"pitch"`
			Actions  [][]json.RawMessage `json:"actions"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 6144)).Decode(&input) != nil || len(input.Actions) > 12 {
			http.Error(w, "Girdi", 400)
			return
		}
		for _, n := range []float64{input.Controls.F, input.Controls.S} {
			if n < -1 || n > 1 {
				http.Error(w, "Hareket", 400)
				return
			}
		}
		a.input, _ = json.Marshal(input)
		a.guestTime = time.Now()
		if a.state == nil {
			enc.Encode(map[string]bool{"waiting": true})
		} else {
			enc.Encode(a.state)
		}
	default:
		http.NotFound(w, r)
	}
}
func main() {
	root := "."
	if _, e := os.Stat("index.html"); e != nil {
		p, _ := os.Executable()
		root = filepath.Dir(p)
	}
	if _, e := os.Stat(filepath.Join(root, "index.html")); e != nil {
		fmt.Println("Oyun ZIP'ini tamamen ayıklayın.")
		time.Sleep(5 * time.Second)
		return
	}
	sock, e := net.Listen("tcp4", ":8765")
	if e != nil {
		fmt.Println("8765 numaralı port kullanımda. Diğer açık odayı kapatın.")
		time.Sleep(8 * time.Second)
		return
	}
	defer sock.Close()
	a := &room{pin: token()[:10]}
	m := http.NewServeMux()
	m.HandleFunc("/oda/", a.api)
	files := map[string]bool{}
	for _, p := range []string{"index.html", "OYNA.html", "arayuz.css", "saha.js", "birlik.js", "goruntu.js", "oyun.js", "karadere.webp", "ses/istasyon.ogg", "ses/karadere.ogg", "ses/tersane.ogg"} {
		files["/"+p] = true
	}
	m.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" && r.Method != "HEAD" {
			http.Error(w, "Yöntem", 405)
			return
		}
		p := r.URL.Path
		if p == "/" {
			p = "/index.html"
		}
		if !files[p] {
			http.NotFound(w, r)
			return
		}
		http.ServeFile(w, r, filepath.Join(root, filepath.FromSlash(strings.TrimPrefix(p, "/"))))
	})
	suffix := ":8765/?birlik=1&oda=" + a.pin
	local := "http://127.0.0.1" + suffix
	fmt.Println("KIRIK FREKANS | YEREL AĞ\nBu pencere oda kapanana kadar açık kalmalı.")
	fmt.Println("Ev sahibi bu bilgisayarda önce açar:", local)
	addresses, _ := net.InterfaceAddrs()
	for _, v := range addresses {
		if addr, ok := v.(*net.IPNet); ok && addr.IP.To4() != nil && addr.IP.IsPrivate() {
			fmt.Println("Aynı Wi-Fi'daki arkadaşına gönder: http://" + addr.IP.String() + suffix)
		}
	}
	if runtime.GOOS == "windows" {
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", local).Start()
	}
	srv := http.Server{Handler: m, ReadHeaderTimeout: 4 * time.Second, ReadTimeout: 8 * time.Second, WriteTimeout: 8 * time.Second, IdleTimeout: 20 * time.Second}
	log.Println(srv.Serve(sock))
}
