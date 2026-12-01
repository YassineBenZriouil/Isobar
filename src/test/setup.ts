import "@testing-library/jest-dom/vitest";

// jsdom has no <dialog> methods; install minimal ones so components can open and close dialogs.
// Some suites run in the node environment, where there is no DOM at all.
if ("HTMLDialogElement" in globalThis) {
  const dialogProto: Partial<Pick<HTMLDialogElement, "showModal" | "close">> = HTMLDialogElement.prototype;
  if (typeof dialogProto.showModal !== "function") {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (typeof dialogProto.close !== "function") {
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
}
