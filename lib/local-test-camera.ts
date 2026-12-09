/** Local QA fixture. The production build tree-shakes this module away. */
export function installLocalTestCamera() {
  if (
    !["127.0.0.1", "localhost"].includes(location.hostname) ||
    !new URLSearchParams(location.search).has("qaCamera")
  )
    return;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 720;
  const draw = () => {
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#eaf0df";
    c.fillRect(0, 0, 960, 720);
    c.fillStyle = "#ed4e32";
    c.fillRect(70, 70, 820, 400);
    c.fillStyle = "#ffffff";
    c.font = "bold 64px sans-serif";
    c.fillText("LOCAL CAMERA TEST", 105, 285);
    c.fillStyle = "#283d30";
    c.font = "28px sans-serif";
    c.fillText("Synthetic frame. Never a real member photo.", 130, 550);
    c.fillText(new Date().toISOString(), 210, 605);
  };
  Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
    configurable: true,
    value: async () => {
      draw();
      const stream = canvas.captureStream(5);
      const timer = setInterval(draw, 200);
      for (const track of stream.getTracks()) {
        const original = track.stop.bind(track);
        track.stop = () => {
          clearInterval(timer);
          original();
        };
      }
      return stream;
    },
  });
}
