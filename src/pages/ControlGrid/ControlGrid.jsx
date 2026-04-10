/**
 * ControlGrid.jsx
 * Wraps the standalone Intelligence Control Grid HTML prototype as a
 * full-bleed iframe inside a React route. The prototype lives at
 * /public/control-grid.html and is served as a static asset by Vite.
 *
 * The React wrapper exists so the page lives inside the app's routing
 * + authentication layer — direct links to the static file would skip
 * the auth guard. The chrome (sidebar, topbar) is hidden via the
 * full-bleed wrapper so the prototype renders edge-to-edge.
 *
 * Route: /admin/control-grid
 */
export default function ControlGrid() {
  return (
    <div
      style={{
        position: 'fixed',
        top: 64,           // below the topbar
        left: 248,         // right of the sidebar
        right: 0,
        bottom: 0,
        background: '#07080C',
        zIndex: 5,
      }}
    >
      <iframe
        src="/control-grid.html"
        title="Nexus Intelligence Control Grid"
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
        }}
      />
    </div>
  );
}
