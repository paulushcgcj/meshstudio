// Package envfile loads KEY=VALUE pairs from a dotenv file into the process
// environment before configuration is read. The Go stdlib has no .env
// support, and the deployment story here (a single-user service on a home
// server) does not warrant a third-party dependency.
//
// Rules, deliberately small:
//   - real environment variables always win; the file only fills gaps,
//   - blank lines and `#` comments are skipped, `export KEY=VALUE` is accepted,
//   - values wrapped in single or double quotes keep their inner text verbatim;
//     otherwise trailing whitespace is trimmed,
//   - a malformed line is an error naming the file and line, so a typo fails
//     loudly at startup instead of silently changing behaviour,
//   - a missing file is NOT an error: the environment is already complete.
package envfile

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

// Load reads path and sets every KEY it defines that is not already present
// in the environment. It reports how many variables were applied.
func Load(path string) (int, error) {
	f, err := os.Open(path)
	if err != nil {
		if os.IsNotExist(err) {
			return 0, nil
		}
		return 0, fmt.Errorf("open env file: %w", err)
	}
	defer f.Close()

	applied := 0
	scanner := bufio.NewScanner(f)
	lineNo := 0
	for scanner.Scan() {
		lineNo++
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		line = strings.TrimPrefix(line, "export ")
		key, value, ok := strings.Cut(line, "=")
		key = strings.TrimSpace(key)
		if !ok || key == "" || strings.ContainsAny(key, " \t") {
			return applied, fmt.Errorf("%s:%d: not a KEY=VALUE assignment: %q", path, lineNo, scanner.Text())
		}
		value = unquote(strings.TrimSpace(value))
		if _, exists := os.LookupEnv(key); exists {
			continue // the real environment always wins
		}
		if err := os.Setenv(key, value); err != nil {
			return applied, fmt.Errorf("set %s: %w", key, err)
		}
		applied++
	}
	if err := scanner.Err(); err != nil {
		return applied, fmt.Errorf("read env file: %w", err)
	}
	return applied, nil
}

// unquote strips ONE layer of matching surrounding quotes.
func unquote(v string) string {
	if len(v) >= 2 && (v[0] == '"' || v[0] == '\'') && v[len(v)-1] == v[0] {
		return v[1 : len(v)-1]
	}
	return v
}
