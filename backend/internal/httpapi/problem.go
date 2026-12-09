package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"
)

// problem is the RFC 9457 response body. Code is the extension member the
// frontend branches on; Type gives it a stable dereferenceable shape.
type problem struct {
	Type   string `json:"type"`
	Title  string `json:"title"`
	Status int    `json:"status"`
	Detail string `json:"detail"`
	Code   string `json:"code"`
}

// apiError carries a decided HTTP failure from parameter validation.
type apiError struct {
	status int
	code   string
	title  string
	detail string
}

func (e *apiError) Error() string { return e.code + ": " + e.detail }

func invalidQueryf(format string, args ...any) *apiError {
	return &apiError{
		status: http.StatusBadRequest,
		code:   "invalid_query",
		title:  "Invalid query parameter",
		detail: sprintf(format, args...),
	}
}

// writeProblem serialises an RFC 9457 body. Details never contain absolute
// filesystem paths: the location of the library root is server-side
// knowledge, and error text is attacker-visible.
func writeProblem(w http.ResponseWriter, status int, code, title, detail string) {
	body, err := json.Marshal(problem{
		Type:   "https://meshstudio.local/errors/" + strings.ReplaceAll(code, "_", "-"),
		Title:  title,
		Status: status,
		Detail: detail,
		Code:   code,
	})
	if err != nil {
		http.Error(w, "", status)
		return
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}
