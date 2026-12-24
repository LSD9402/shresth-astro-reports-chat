# Public competitor review — ClickAstro report workflow

**Review date:** 24 December 2026  
**Scope:** Public website copy and public button behaviour only. No account access, private API probing, personal birth data, form submission or payment activity.

## Publicly visible product categories

The public Horoscope Report page describes a long-form report with Panchanga, Bhava/house analysis, personality themes, education, career, marriage, wealth/business, Dasha–Apahara periods, Yogas, favourable periods, transit forecasts, Dosha analysis, remedies, charts and tables. It states that its Premium report is more than 60 pages and offers 11 language choices.

The public comparison presents three delivery formats: free/basic online viewing, a paid PDF delivered by email or WhatsApp, and a higher-tier printed book. The page shows partial coverage for several sections in Basic and fuller coverage in paid tiers. Prices and offers are dynamic and are not used as the price basis for this product.

The public “View Sample Report” control opens a language selector. During this review, the English sample link `https://www.clickastro.com/horoscope-samples/indepthhoroscope-eng.pdf` returned 404, so the report's actual page design and text could not be inspected. Do not infer unseen report pages from marketing claims.

## Clean-room product requirements

Use the publicly visible categories as a feature checklist, not as a design or text template. The Shresth product must use its own visual identity, original explanations, original layout, and rule definitions that are traceable to their sources.

Suggested report modules:
1. Birth profile, time accuracy, location and calculation conventions.
2. Chart summary and D1 Rashi placements.
3. Birth Panchanga, clearly separating sunrise-anchored calendar values from instant Moon Nakshatra.
4. Lagna, Bhava signs, house lords, occupants and aspects.
5. Graha-by-Graha analysis with degree, dignity, Nakshatra/Pada, retrograde/combust status and relevant varga references.
6. Divisional charts, beginning with D9 and D10 when the birth time supports them.
7. Rule-based Yoga and Doṣa findings, including matched conditions, exclusions, cancellations and checks that were not evaluated.
8. Vimshottari Mahadasha, Antardasha and Pratyantardasha timelines.
9. Integrated life-domain themes and future-period context only where the computed chart evidence supports it.
10. Calculation method, uncertainty, source traceability and limitations.

## Product presentation

- Keep the chart and calculation result separate from the narrative explanation.
- Every chart-specific statement should cite its computed evidence.
- Show “not evaluated” and “provisional” as explicit states. Do not convert missing data into a negative finding.
- Provide an interactive web report first, with a professional, searchable PDF export after the PDF pipeline is implemented and tested.
- Chat must be grounded in the saved chart context and repeat the source placement or period for each chart-specific answer.

## Intellectual-property boundary

This review records public product categories and user-visible workflow behaviour. It does not copy ClickAstro report prose, paid report pages, source code, visual assets, branding, or non-public endpoints.
