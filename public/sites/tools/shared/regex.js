self.onmessage = ({ data: v }) => {
  try {
    if (v.regex) {
      if (/\$[`']/.test(v.replace))
        throw Error("Prefix and suffix substitutions are unsupported.");
      const result = v.input.replace(new RegExp(v.find, "g"), v.replace);
      self.postMessage({ result });
      return;
    }
    const pattern = new RegExp(v.pattern, v.flags);
    const results = pattern.global
      ? v.input.matchAll(pattern)
      : [pattern.exec(v.input)].filter(Boolean);
    let count = 0;
    const lines = [];
    for (const match of results) {
      count++;
      if (count <= 500)
        lines.push(`${count}. "${match[0].slice(0, 500)}" at ${match.index}`);
    }
    self.postMessage({
      result: count ? `Matches: ${count}\n${lines.join("\n")}` : "No matches.",
    });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
