# Structure-aware retrieval (STAIR evaluation)

## Product implementation

The product now has a deterministic, table-of-contents-aware retrieval layer in src/stair-retriever.js. It maps a question to an allowed knowledge-section identifier, returns the section path and source label, and can attach server-computed chart evidence for the matching topic. A whitelist validates every returned section ID.

This is useful as the first retrieval stage because it is auditable and cannot return a section that is not in the index. Chat and report prompts use it as contextual reference data. Computed chart facts remain authoritative.

## Important distinction

The implementation is STAIR-style structural routing, not a trained reproduction of the IBM STAIR generative retriever. The research method uses a trained model to map a passage and table of contents to a section identifier, with a trie that restricts output to valid section titles. The supplied independent implementation trains a LoRA model and retrains for each document collection. This repository has not trained or deployed that separate retrieval model.

Do not claim that a trained STAIR model is running. The system status endpoint reports deterministic-index and trainedGenerativeRetriever=false until a trained, benchmarked model is added.

## Next research phase

1. Build a legally reusable Jyotisha source corpus with source title, edition, section hierarchy, page/verse coordinates and license.
2. Generate a table of contents for each source and map every interpretive rule to a source section.
3. Build query-to-section training pairs and a held-out evaluation set.
4. Train a dedicated retrieval model on the Colab GPU in a separate runtime from Qwen inference.
5. Measure Recall@1/3, MRR, nDCG, invalid-title rate, evidence citation coverage and retrieval latency against BM25.
6. Deploy the trained model only if it beats deterministic lexical retrieval on the held-out Jyotisha benchmark. Preserve a deterministic fallback and exact section-ID validation.

References:
- IBM STAIR paper: https://arxiv.org/abs/2609.03874
- Independent implementation: https://github.com/mithilai/stair-toc-retrieval
