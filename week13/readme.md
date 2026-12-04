# Understanding Mathematical Proofs in Lean

## 1. What I Learned

Lean is a proof assistant: a programming language and a logical system that can check whether a mathematical argument is valid. In an ordinary written proof, a reader has to examine each step and decide whether the reasoning is correct. In Lean, the theorem is written as a formal statement, and the proof must be expressed in a form that Lean can verify.

A Lean theorem has two important parts:

- **The proposition:** the mathematical statement that needs to be proved.
- **The proof:** a formal construction showing that the proposition follows from the available assumptions and rules.

For example:

```lean
theorem and_swap (P Q : Prop) : P âˆ§ Q â†’ Q âˆ§ P := by
  intro h
  exact And.intro h.right h.left
```

This theorem says that if both `P` and `Q` are true, then `Q` and `P` are also true. The command `intro h` assumes the premise and gives it the name `h`. The proof then uses the two parts of that assumption in the opposite order to construct `Q âˆ§ P`.

## 2. Why Does Lean Consider a Proof Complete?

A proof is complete when Lean can verify that the proof term establishes exactly the proposition stated by the theorem. It is not enough for the code to look convincing or for an AI system to say that the reasoning is correct.

Lean checks the formal proof using its trusted kernel. If the proof contains an invalid step, a type mismatch, or an unfinished goal, the check will fail. Tactics can make proof-writing shorter, but the result they produce still has to pass the kernel's check.

In practical terms, a completed proof should meet these conditions:

1. The theorem statement expresses the intended claim.
2. Every required assumption is available and used correctly.
3. Every goal has been solved.
4. There are no unfinished placeholders such as `sorry`.
5. Lean accepts the declaration when the project is checked.

This is why a successful Lean check is meaningful: the system has verified the formal derivation rather than merely reviewed an explanation in natural language.

## 3. The Role of AI

AI can help explore possible proof strategies, explain unfamiliar Lean syntax, suggest lemmas, and turn an informal idea into a first draft. However, an AI-generated proof is only a proposal until Lean checks it.

My understanding is that AI and Lean have different responsibilities:

- **AI helps create and explain a candidate proof.**
- **Lean checks whether that candidate is formally valid.**

If Lean reports an error or leaves a goal open, the proof is not finished, even if the AI explanation sounds persuasive. This makes Lean useful for checking AI-assisted mathematical work: the final decision is made by the proof checker, not by the confidence of the generated answer.

## 4. What MiniLib Adds

The `ccc-lean/lean-minilib` project is described as a compact mathematical library for Lean 4, similar in purpose to a smaller Mathlib. Its README says that it covers topics including logic, set theory, number theory, algebra, linear algebra, real analysis, topology, probability, and statistics.

An important design point is that MiniLib does not depend on Mathlib; it is built using Lean core. The project also emphasizes transparency about axioms and automated checks for declarations. This matters because a theorem is only as trustworthy as the foundations and assumptions on which its proof depends.

MiniLib therefore provides mathematical definitions and previously established results that can be reused. Reusing a lemma does not make a proof incomplete. The important requirement is that the referenced result is available under its stated assumptions and that Lean can verify the complete chain of reasoning.

## 5. Conclusion

I understand a Lean proof as a machine-checkable mathematical argument. A human or an AI may propose the reasoning, and tactics may help construct it, but Lean's kernel checks whether the formal proof really proves the stated theorem. A proof counts as complete only after all goals are closed and the declaration is accepted without unfinished placeholders. This separation between generating a proof and verifying it is the main reason Lean is valuable for reliable mathematical formalization.

## References

- MiniLib repository: https://github.com/ccc-lean/lean-minilib/
- MiniLib Logic book: https://ccc-lean.github.io/lean-minilib-books/book/html/Logic.html
- Lean learning resources: https://leanprover-community.github.io/lean3/learn.html
- Mathematics in Lean: https://leanprover-community.github.io/mathematics_in_lean/
