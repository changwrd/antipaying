package email

import (
	"bytes"
	"html/template"
	"os"
	"strings"
	"testing"
)

func read(t *testing.T, path string) string {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return strings.TrimSpace(strings.ReplaceAll(string(data), "\r\n", "\n"))
}

func TestLocalizedOTP(t *testing.T) {
	for _, kind := range []string{"signup", "recovery"} {
		source := read(t, "../docs/email/combined/"+kind+".html")
		if len(source) >= 5000 || strings.Count(source, "{{ .Token }}") != 1 {
			t.Fatal(kind, "size or token")
		}
		parsed := template.Must(template.New(kind).Parse(source))
		run := func(data any, locale string) {
			t.Helper()
			var out bytes.Buffer
			err := parsed.Execute(&out, map[string]any{"Data": data, "Token": "012345"})
			if err != nil {
				t.Fatal(err)
			}
			expected := strings.Replace(read(t, "../docs/email/"+locale+"/"+kind+".html"), "{{ .Token }}", "012345", 1)
			if strings.TrimSpace(out.String()) != expected {
				t.Fatalf("%s failed for %v", kind, data)
			}
			if err := os.Getenv("EMAIL_PREVIEW_DIR"); err != "" {
				if e := os.WriteFile(err+"/"+locale+"-"+kind+".html", out.Bytes(), 0600); e != nil {
					t.Fatal(e)
				}
			}
		}
		for _, lang := range []string{"en", "ar", "de", "es", "fr", "he", "ja", "ko", "zh-CN"} {
			run(map[string]any{"locale": lang}, lang)
		}
		for _, data := range []any{nil, map[string]any{}, map[string]any{"other": true}, map[string]any{"locale": "unknown"}, map[string]any{"locale": 12}, map[string]any{"locale": "<script>"}} {
			run(data, "en")
		}
	}
}
