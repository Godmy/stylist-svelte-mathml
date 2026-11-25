import type { ComputeIntersectAll } from '$stylist/theme/type/compute/intersect-all';
import type { HTMLAttributes } from 'svelte/elements';
import type { SlotMathmlGlobal } from '$stylist/mathml/interface/slot/mathml-global';

/** `<mmultiscripts>`: Base with postscript and prescript pairs separated by mprescripts. */
export interface RecipeMathmlMmultiscripts extends ComputeIntersectAll<
	[HTMLAttributes<MathMLElement>, SlotMathmlGlobal]
> {
	/** Bound DOM node (`bind:element`). */
	element?: MathMLElement | null;
}
