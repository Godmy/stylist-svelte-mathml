import { checkMathmlNode } from '$stylist/mathml/function/check/mathml-node';
import type { RecipeMathmlFormula } from '$stylist/mathml/interface/recipe/mathml-formula';
/** Reactive behavior of mathml-formula; props are read lazily when needed. */
export function createMathmlFormulaComponentState(
	getProps: () => Pick<RecipeMathmlFormula, 'nodes'> & {
		nodes: Exclude<RecipeMathmlFormula['nodes'], undefined>;
	}
) {
	const props = $derived(getProps());
	$effect(() => {
		if (import.meta.env.DEV && !props['nodes'].every((node) => checkMathmlNode(node)))
			console.warn('[MathmlFormula] Tree breaks MathML Core content models', props['nodes']);
	});
	return {};
}
export default createMathmlFormulaComponentState;
