function committedLetters(field, state, count) {
  let selection = null,
    word = "",
    composition = false;
  const ticks = document.querySelector(".meter-ticks");
  const clean = (s) => s.toLowerCase().replace(/[^a-z]/g, "");
  field.addEventListener("compositionstart", () => {
    composition = true;
    selection = [field.selectionStart, field.selectionEnd];
  });
  return {
    reset() {
      selection = null;
      word = "";
      composition = false;
    },
    before(e) {
      if (e.isComposing || composition) return;
      if (e.inputType.startsWith("insert") && /[^a-z]/i.test(e.data || "")) {
        e.preventDefault();
        return;
      }
      selection = [field.selectionStart, field.selectionEnd];
    },
    commit(e) {
      if (e.type === "compositionend") {
        if (!composition) return false;
        composition = false;
      } else if (composition || e.isComposing) return false;
      const text = clean(field.value),
        old = state.previousInput,
        caret = clean(field.value.slice(0, field.selectionStart)).length;
      if (text !== field.value) {
        field.value = text;
        field.setSelectionRange(caret, caret);
      }
      let [i, j] = selection || [0, old.length];
      const end = text.length - old.length + j;
      let inserted;
      if (
        selection &&
        end >= i &&
        text.slice(0, i) === old.slice(0, i) &&
        text.slice(end) === old.slice(j)
      )
        inserted = text.slice(i, end);
      else {
        i = 0;
        j = old.length;
        let k = text.length;
        while (i < j && i < k && old[i] === text[i]) i++;
        while (j > i && k > i && old[j - 1] === text[k - 1]) {
          j--;
          k--;
        }
        inserted = text.slice(i, k);
      }
      selection = null;
      if (inserted && !e.inputType?.startsWith("history")) count(inserted, i);
      else {
        document.querySelector("#input-status").textContent = "EDIT";
        document.querySelector("#input-status").classList.remove("error");
        document.querySelector("#game-panel").classList.remove("signal-error");
      }
      state.previousInput = text;
      return true;
    },
    render(target) {
      const value = state.previousInput;
      if (word !== state.currentWord) {
        word = state.currentWord;
        ticks.replaceChildren(
          ...Array.from(word, () => document.createElement("i")),
        );
        target.replaceChildren(
          ...Array.from(word, (ch) => {
            const span = document.createElement("span");
            span.textContent = ch;
            return span;
          }),
        );
        target.style.setProperty("--length", word.length);
      }
      for (let i = 0; i < word.length; i++) {
        const span = target.children[i],
          cls =
            (i >= value.length
              ? ""
              : value[i] === word[i]
                ? "correct"
                : "incorrect") + (field.selectionStart === i ? " current" : "");
        if (span.className !== cls) {
          span.className = cls;
          ticks.children[i].className =
            i >= value.length ? "" : value[i] === word[i] ? "filled" : "missed";
        }
      }
    },
  };
}
