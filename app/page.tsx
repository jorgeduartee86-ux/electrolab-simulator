import type { Metadata } from "next";
import ElectroLab from "./ElectroLab";

export const metadata: Metadata = {
  title: "ElectroLab Simulator",
  description: "Editor y simulador eléctrico interactivo educativo.",
};

export default function Home() {
  return <ElectroLab />;
}

