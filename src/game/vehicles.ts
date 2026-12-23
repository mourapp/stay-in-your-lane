/** Stage-matched vehicle identity for the 3D chase camera. */

export type VehicleStage = "kid" | "bridge" | "teen" | "ybridge" | "young" | "adult" | "yacht";
export type VehicleKind = "bicycle" | "sports-car" | "young-sedan" | "executive-suv" | "luxury-yacht";

export function vehicleKindForStage(stage: VehicleStage): VehicleKind {
  if (stage === "kid") return "bicycle";
  if (stage === "bridge" || stage === "teen") return "sports-car";
  if (stage === "ybridge" || stage === "young") return "young-sedan";
  if (stage === "adult") return "executive-suv";
  return "luxury-yacht";
}

export function vehicleLabelForStage(stage: VehicleStage): string {
  const kind = vehicleKindForStage(stage);
  if (kind === "bicycle") return "Kid Bike";
  if (kind === "sports-car") return "Sports Car";
  if (kind === "young-sedan") return "Young Adult Sedan";
  if (kind === "executive-suv") return "Executive SUV";
  return "Luxury Yacht";
}
