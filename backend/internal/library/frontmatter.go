package library

import "strings"

// Frontmatter is the minimally parsed YAML header of an info.md. The observed
// files are flat `key: value` lines with optional quoting and inline lists
// (domain: ['3d-printing']), so a line scanner is enough and no YAML
// dependency is justified. Values keep their raw text; use [Frontmatter.List]
// for inline lists.
type Frontmatter map[string]string

// ParseFrontmatter splits an info.md into its frontmatter pairs and Markdown
// body. A file without a leading --- fence yields an empty map and the whole
// text as body, which is the common case: only 52 of ~102 projects have
// metadata at all.
func ParseFrontmatter(data []byte) (Frontmatter, string) {
	fm := Frontmatter{}
	text := strings.TrimPrefix(string(data), "\ufeff")
	if !strings.HasPrefix(text, "---") {
		return fm, text
	}
	lines := strings.Split(text, "\n")
	closing := -1
	for i := 1; i < len(lines); i++ {
		if strings.TrimSpace(lines[i]) == "---" {
			closing = i
			break
		}
	}
	if closing < 0 {
		return fm, text
	}
	for _, line := range lines[1:closing] {
		key, value, ok := strings.Cut(line, ":")
		if !ok {
			continue
		}
		key = strings.TrimSpace(key)
		value = strings.TrimSpace(value)
		if len(value) >= 2 {
			if q := value[0]; (q == '"' || q == '\'') && value[len(value)-1] == q {
				value = value[1 : len(value)-1]
			}
		}
		if key != "" {
			fm[key] = value
		}
	}
	return fm, strings.TrimLeft(strings.Join(lines[closing+1:], "\n"), "\n")
}

// List parses an inline YAML list value such as ['a', "b"] into its items.
// Items containing commas inside quotes are not expected in the surveyed data.
func (fm Frontmatter) List(key string) []string {
	raw := strings.TrimSpace(fm[key])
	if !strings.HasPrefix(raw, "[") || !strings.HasSuffix(raw, "]") {
		if raw == "" {
			return nil
		}
		return []string{strings.Trim(raw, `"'`)}
	}
	raw = raw[1 : len(raw)-1]
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	var out []string
	for _, item := range strings.Split(raw, ",") {
		if item = strings.TrimSpace(item); item != "" {
			out = append(out, strings.Trim(item, `"'`))
		}
	}
	return out
}
