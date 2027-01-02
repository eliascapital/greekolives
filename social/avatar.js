// Pixel olive avatars: a colour and a hat you got as a gift.
(function () {
  const BODY = [
    "..........aaa...", ".........abbaa..", "........c.aaa...", ".......c........", "......dcdd......",
    ".....deeeed.....", "....deffeegd....", "...deffeeeegd...", "...defeeeeegd...", "..dehfeeeeeggd..",
    "..deheeeeeeggd..", "..deheeeeeeggd..", "..deeeeeeeeggd..", "..deeeeeeegggd..", "...deeeeeeggd...",
    "...deeeeegggd...", "....deeegggd....", ".....dggggd.....", "......dddd......"];
  // base, light, dark, shine
  const COLOURS = [
    ["#5c2453", "#7e3a72", "#3a1436", "#d9a6cc"], ["#6f9432", "#8fb84a", "#48651c", "#dcecb0"],
    ["#b3382f", "#d65a4c", "#7a1f1c", "#ffc2b5"], ["#2f6fb3", "#4f93d9", "#1d4677", "#bfe0ff"],
    ["#c98a1f", "#e8ad43", "#8a5a0e", "#ffe9b0"], ["#20877f", "#38aea4", "#115650", "#b5f0e9"],
    ["#c2578f", "#e07fb1", "#87345f", "#ffd3e8"], ["#4a4a55", "#686876", "#2c2c34", "#c9c9d6"]];
  const G = "#ffcf4a", g = "#c98a1f", K = "#14100f", W = "#ffffff", R = "#e0473c", P = "#5a3fb0", p = "#3d2980", B = "#3f8fe0";
  // [x, y, width, height, colour]
  const HATS = {
    flower: [[4, 2, 2, 5, W], [3, 3, 4, 3, W], [4, 3, 2, 3, G], [3, 3, 1, 1, "#ffd3e8"], [6, 5, 1, 1, "#ffd3e8"]],
    party: [[7, -3, 2, 1, G], [7, -2, 2, 2, R], [6, 0, 4, 2, B], [5, 2, 6, 2, R], [4, 4, 8, 2, B], [6, 3, 1, 1, W], [9, 1, 1, 1, W], [8, 5, 1, 1, W]],
    shades: [[3, 9, 10, 1, K], [4, 10, 3, 2, K], [9, 10, 3, 2, K], [4, 10, 1, 1, W], [9, 10, 1, 1, W]],
    phones: [[5, 2, 6, 1, K], [4, 3, 8, 1, K], [3, 4, 2, 3, K], [11, 4, 2, 3, K], [1, 7, 3, 5, R], [12, 7, 3, 5, R], [1, 8, 1, 3, K], [14, 8, 1, 3, K]],
    cap: [[6, 2, 4, 1, R], [5, 3, 6, 1, R], [4, 4, 8, 2, R], [4, 6, 12, 1, "#8f2620"], [7, 3, 2, 2, W]],
    wizard: [[9, -4, 2, 1, P], [8, -3, 3, 1, P], [7, -2, 3, 2, P], [6, 0, 5, 2, P], [5, 2, 6, 2, P], [5, 4, 7, 1, G], [2, 5, 12, 2, p], [7, 1, 1, 1, G], [9, 3, 1, 1, G]],
    crown: [[4, 1, 1, 4, G], [7, 0, 2, 5, G], [11, 1, 1, 4, G], [5, 3, 6, 2, G], [4, 5, 8, 1, g], [7, 3, 2, 1, R], [5, 4, 1, 1, B], [10, 4, 1, 1, B]],
    halo: [[5, -3, 6, 1, G], [3, -2, 2, 1, G], [11, -2, 2, 1, G], [5, -1, 6, 1, g]]
  };
  function rects(list) { return list.map(r => `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="${r[4]}"/>`).join(""); }
  function svg(colour, hat, bare) {
    const c = COLOURS[colour] || COLOURS[0];
    const pal = { a: "#7fa83a", b: "#4e6e1f", c: "#6b4a22", d: "#1c0a1b", e: c[0], h: c[1], g: c[2], f: c[3] };
    const out = [];
    if (!bare) {
      BODY.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) out.push([x, y, 1, 1, pal[ch]]); }));
      out.push([5, 9, 2, 3, W], [9, 9, 2, 3, W], [6, 10, 1, 2, K], [10, 10, 1, 2, K], [7, 13, 2, 1, "#1c0a1b"]);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -4 16 23" shape-rendering="crispEdges" aria-hidden="true">${rects(out)}${rects(Object.hasOwn(HATS, hat) ? HATS[hat] : [])}</svg>`;
  }
  window.OliveAvatar = { svg, colours: COLOURS.map(c => c[0]) };
})();
