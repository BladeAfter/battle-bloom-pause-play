// Botanical variants share the original atlas and eye calibration.
export const flowerCell = (id: number) => (id === 22 ? 5 : id === 23 ? 1 : id);
export function flowerArt(id: number) {
  const cell = flowerCell(id);
  return {
    backgroundImage: "url(/bloom/lite/plants.webp)",
    backgroundSize: "600% 400%",
    backgroundPosition: (cell % 6) * 20 + "% " + (Math.floor(cell / 6) * 100) / 3 + "%",
    ...(cell === id
      ? {}
      : {
          filter:
            id === 22 ? "hue-rotate(104deg) saturate(1.4)" : "hue-rotate(66deg) saturate(1.7)",
        }),
  };
}
