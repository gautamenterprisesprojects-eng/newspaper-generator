export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    // Let Next finish listening before recovered jobs open the local editor.
    setTimeout(() => {
      void import("./lib/nms/nmsPdfJob")
        .then(({ getNmsPdfQueue }) => getNmsPdfQueue().ready)
        .catch((error: unknown) => console.error("[NMS PDF queue] startup recovery failed", error));
    }, 5000).unref();
  }
}
