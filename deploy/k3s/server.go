package main

import (
	"context"
	"crypto/sha256"
	"embed"
	"fmt"
	"io/fs"
	"log"
	"mime"
	"net/http"
	"os"
	"os/signal"
	"path"
	"strings"
	"syscall"
	"time"
)

//go:embed public
var site embed.FS
var revision = "development"

// Measure only the time to the first response header. Never echo a client trace ID.
type timingWriter struct {
	http.ResponseWriter
	start time.Time
	sent  bool
}

func (w *timingWriter) WriteHeader(status int) {
	if !w.sent {
		w.sent = true
		w.Header().Set("X-Portfolio-Duration", fmt.Sprint(time.Since(w.start).Microseconds()))
	}
	w.ResponseWriter.WriteHeader(status)
}

func (w *timingWriter) Write(p []byte) (int, error) {
	if !w.sent {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(p)
}

func handler() http.Handler {
	root, err := fs.Sub(site, "public")
	if err != nil {
		panic(err)
	}
	for ext, typ := range map[string]string{".webp": "image/webp", ".woff2": "font/woff2", ".pdf": "application/pdf", ".xml": "application/xml"} {
		if err := mime.AddExtensionType(ext, typ); err != nil {
			panic(err)
		}
	}
	tags := map[string]string{}
	err = fs.WalkDir(root, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, e := fs.ReadFile(root, p)
		tags[p] = fmt.Sprintf("\"%x\"", sha256.Sum256(b))
		return e
	})
	if err != nil || tags["index.html"] == "" {
		panic("missing portfolio")
	}
	files := http.FileServerFS(root)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if len(r.Header.Get("traceparent")) == 55 {
			w = &timingWriter{ResponseWriter: w, start: time.Now()}
			if name, err := os.Hostname(); err == nil {
				w.Header().Set("X-Portfolio-Instance", name)
			}
		}
		h := w.Header()
		h.Set("X-Portfolio-Revision", revision)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "SAMEORIGIN")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.Set("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
		if r.Method != "GET" && r.Method != "HEAD" {
			w.WriteHeader(405)
			return
		}
		if r.URL.Path == "/healthz" {
			w.WriteHeader(200)
			return
		}
		p := strings.TrimPrefix(r.URL.Path, "/")
		if p == "" || strings.HasSuffix(p, "/") {
			p += "index.html"
		}
		if tags[p] == "" {
			if tags[p+"/index.html"] != "" && fs.ValidPath(p) {
				http.Redirect(w, r, path.Base(p)+"/", 301)
				return
			}
			http.NotFound(w, r)
			return
		}
		h.Set("ETag", tags[p])
		switch path.Ext(p) {
		case ".woff2", ".png", ".webp", ".svg", ".jpg", ".ico":
			h.Set("Cache-Control", "public, max-age=2592000")
		default:
			h.Set("Cache-Control", "no-cache, must-revalidate")
		}
		if strings.HasSuffix(r.URL.Path, "/index.html") {
			r.URL.Path = strings.TrimSuffix(r.URL.Path, "index.html")
		}
		files.ServeHTTP(w, r)
	})
}

func main() {
	server := &http.Server{Addr: ":8080", Handler: handler(), ReadHeaderTimeout: 5 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 45 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()
	go func() {
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal(err)
		}
	}()
	<-ctx.Done()
	time.Sleep(2 * time.Second)
	drain, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	if err := server.Shutdown(drain); err != nil {
		log.Print(err)
	}
}
