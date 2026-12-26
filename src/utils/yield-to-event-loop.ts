/**
 * Resolves after the event loop has run, so the page can paint and handle input between the steps
 * of long work on the main thread (PDF.js runs there, see the worker import in attachment-utils.ts).
 * A MessageChannel message is a task without the 4 ms minimum that nested setTimeout calls get, and
 * unlike requestAnimationFrame it does not wait for a frame or stop in a background tab.
 */
export function yieldToEventLoop(): Promise<void> {
	return new Promise((resolve) => {
		const { port1, port2 } = new MessageChannel();
		port1.onmessage = () => {
			port1.close();
			resolve();
		};
		port2.postMessage(undefined);
	});
}
