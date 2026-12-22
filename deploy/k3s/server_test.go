package main

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSite(t *testing.T) {
	h := handler()
	for p, status := range map[string]int{"/": 200, "/index.html": 200, "/about": 301, "/about/": 200, "/demo/": 200, "/lab/": 200, "/lab/opspilot/": 200, "/lab/itsm/": 200, "/lab/wecom-desk/": 200, "/projects.html": 200, "/status/": 200, "/projects/ops-pilot.html": 200, "/assets/js/main.js": 200, "/assets/xiuhu.pdf": 200, "/assets/": 404, "/.git/config": 404, "/blog/": 404, "/not-found": 404} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", p, nil))
		if w.Code != status || status == 200 && (w.Body.Len() == 0 || w.Header().Get("ETag") == "") {
			t.Errorf("%s %d", p, w.Code)
		}
		if strings.HasSuffix(p, ".js") && !strings.Contains(w.Header().Get("Content-Type"), "javascript") {
			t.Error("javascript MIME")
		}
	}
}

func TestCache(t *testing.T) {
	h := handler()
	first := httptest.NewRecorder()
	h.ServeHTTP(first, httptest.NewRequest("GET", "/assets/js/main.js", nil))
	next := httptest.NewRequest("GET", "/assets/js/main.js", nil)
	next.Header.Set("If-None-Match", first.Header().Get("ETag"))
	w := httptest.NewRecorder()
	h.ServeHTTP(w, next)
	if w.Code != 304 {
		t.Fatal(w.Code)
	}
}

func TestTraceObservation(t *testing.T) {
	h := handler()
	for _, enabled := range []bool{true, false} {
		req := httptest.NewRequest("GET", "/", nil)
		if enabled {
			req.Header.Set("traceparent", "00-0123456789abcdef0123456789abcdef-0123456789abcdef-01")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if (w.Result().Header.Get("X-Portfolio-Duration") != "") != enabled || w.Code != 200 {
			t.Fatal("trace headers")
		}
	}
}
