# Mesh Studio

A 3D visualizing app, where a Go backend serves 3D models to a WebGL frontend for interactive rendering.

## Features
- Load and display 3D models in real-time
- Interactive camera controls (rotate, zoom, pan)
- Support for multiple 3D file formats
- Efficient rendering using WebGL

## Architecture
- **Backend:** Go server that handles model storage and serves them via HTTP endpoints.
- **Frontend:** WebGL-based client for rendering and interacting with 3D models.

## Getting Started
1. Clone the repository
2. Run the Go server: `go run main.go`
3. Open the frontend in a web browser and connect to the backend server.