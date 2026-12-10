package library

import (
	"os"
	"strings"
)

// Format and kind vocabularies. The format enum follows the library survey
// (which overrides the contract): every extension measured on the NAS is
// named. Renderable is true for formats the frontend can load in-browser
// (STL/OBJ/3MF/GLB/GLTF) plus BLEND and SCAD, which the backend converts to
// GLB/STL on request (internal/convert); a server without the tool answers
// 501 for them.
var modelExts = map[string]bool{
	"stl": true, "obj": true, "3mf": true, "glb": true, "gltf": true,
	"step": true, "chitubox": true, "lys": true, "zip": true, "blend": true, "scad": true,
}

var imageExts = map[string]bool{"png": true, "jpg": true, "jpeg": true, "gif": true, "webp": true}

var docExts = map[string]bool{"md": true, "txt": true}

const (
	KindModel    = "model"
	KindImage    = "image"
	KindDocument = "document"
)

func extOf(name string) string {
	if i := strings.LastIndex(name, "."); i >= 0 {
		return strings.ToLower(name[i+1:])
	}
	return ""
}

// Format classifies a filename into the contract format enum. jpeg folds to
// jpg to mirror the frontend's formatFromName; anything unmeasured is
// "unknown" rather than a guess.
func Format(name string) string {
	switch ext := extOf(name); ext {
	case "stl", "3mf", "glb", "gltf", "obj", "step", "chitubox", "lys", "zip", "blend", "scad",
		"png", "gif", "webp", "md", "txt":
		return ext
	case "jpg", "jpeg":
		return "jpg"
	default:
		return "unknown"
	}
}

// Kind mirrors the frontend's kindFromFormat so the UI discriminator and the
// fixture behaviour agree: renderable is decided separately, never from kind.
func Kind(format string) string {
	switch format {
	case "png", "jpg", "gif", "webp":
		return KindImage
	case "md", "txt":
		return KindDocument
	default:
		return KindModel
	}
}

// isHidden covers the survey's hard rule: dotfiles, dot-directories and
// __pycache__ are never listed or served (the root .env holds a live token).
func isHidden(name string) bool {
	return strings.HasPrefix(name, ".") || name == "__pycache__"
}

func isModelExt(ext string) bool { return modelExts[ext] }

// isRenderableModelFormat reports whether the frontend can render this model
// format: natively in-browser for STL/OBJ/3MF/GLB/GLTF, and for BLEND and
// SCAD via the backend's on-demand conversion to GLB/STL (the asset endpoint
// answers 501 with a problem+json detail when no converter is installed,
// which the viewer shows as a load error rather than a silent no-op).
func isRenderableModelFormat(format string) bool {
	switch format {
	case "stl", "obj", "3mf", "glb", "gltf", "blend", "scad":
		return true
	default:
		return false
	}
}

// isProject decides a directory's role by its contents, never by its name:
// the library mixes downloaded projects (files/ + images/ + info.md),
// hand-organised projects (loose model files, no metadata) and category
// folders (subdirectories only) at the same depths. A directory is a project
// when it holds info.md, a files/ directory, or at least one direct model
// file; anything else is a category.
func isProject(entries []os.DirEntry) bool {
	for _, e := range entries {
		if e.IsDir() {
			if e.Name() == "files" {
				return true
			}
			continue
		}
		if strings.EqualFold(e.Name(), "info.md") {
			return true
		}
		if isModelExt(extOf(e.Name())) {
			return true
		}
	}
	return false
}
