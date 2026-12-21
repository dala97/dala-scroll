export function createReducedMotion(): { readonly current: boolean } {
	let matches = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;

		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		const sync = () => {
			matches = query.matches;
		};

		sync();
		query.addEventListener('change', sync);

		return () => query.removeEventListener('change', sync);
	});

	return {
		get current() {
			return matches;
		}
	};
}
