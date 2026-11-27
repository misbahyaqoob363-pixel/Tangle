# Relationship Analysis Engine (Agent Upgrade)

An evidence-grounded, multi-pass psychological analysis engine for interpersonal conversations (WhatsApp exports and screenshots).

## Architecture & Pipeline

The system upgrades from single-prompt generation to a deterministic + multi-pass LLM pipeline:

1. **`parseChat` (deterministic)**:
   - Line parser assigning message IDs, timestamps, and speaker roles.
   - Detects participant names automatically.
2. **`computeMetrics` (deterministic code)**:
   - Deterministic behavioral metrics calculated in code: initiation share %, message volume %, words per message, median reply latency, reply latency trends over time, double-text count, silence breaks (3+ day gaps), questions asked %, and late-night message share %.
   - Includes multilingual lexicons for apologies, future commitments, plan deflections, and endearments across English, Roman Urdu, and Hinglish.
3. **`tagChunks` (Pass 1 - Gemini)**:
   - Evaluates messages in overlapping chunks using the lens' specific tag vocabulary.
4. **`validateTags` (Anti-hallucination)**:
   - Verifies that every tagged quote contiguously and verbatim exists in the specified message ID. Drops invalid tags.
5. **`aggregateTags` (code)**:
   - Computes tag counts and attaches verified evidence per participant.
6. **`detectSafety`**:
   - Detects safety triggers (threats, self-harm mentions, coercion). When triggered, surfaces a resources-first screen before report display.
7. **`Synthesis` (Pass 2 - Gemini)**:
   - Evaluates communication dimensions, lens-specific indices, say-do gaps, behavioral sequences, and individual strengths/weaknesses.
8. **`pruneUnsupported` & `llmVerify` (Pass 3)**:
   - Drops any claim whose evidence does not exist; caps confidence on sparse evidence.
   - Audits for fairness and bias. Performs one revision if one-sidedness is flagged.

---

## 8 Relationship Lenses

Located in `/lenses`:
1. **`situationship.js`**: Ambiguity score, effort asymmetry, hot/cold cycles, clarity of intent.
2. **`spouses.js`**: Gottman Four Horsemen (criticism, contempt, defensiveness, stonewalling), repair attempt success rate, 5:1 positive/negative ratio, domestic & mental load balance.
3. **`ex.js`**: Boundary respect, hoovering & breadcrumbing signals, closure vs emotional entanglement, coercive control signals.
4. **`family.js`**: Bowen systems, enmeshment vs differentiation, obligation & filial guilt language, adult autonomy respect.
5. **`work.js`**: Amy Edmondson psychological safety, power dynamics, scope creep, blame-shifting vs accountability.
6. **`friends.js`**: Reciprocity balance, emotional availability during hardship, conversational shift vs support responses, celebration vs envy.
7. **`dating.js`**: Courtship pacing, consistency, reciprocal vulnerability, intentionality clarity.
8. **`other.js`**: Nonviolent communication principles, mutual civility, active listening depth, collaborative effort.

---

## Setup & Running

### Requirements
- Node.js v18+
- `GEMINI_API_KEY` set in environment or in `.env.local`

### Start Server
```bash
node server.js
```
The app runs on `http://localhost:3000`.

### Running Evaluation Tests
```bash
node evals/run.js
```
Verifies evidence existence, score ranges, and strict zero-tolerance for diagnostic labels.

---

## How to Add a New Lens

1. Create `lenses/<new_lens>.js` following the structure of `lenses/situationship.js`:
   - `id`: unique string identifier.
   - `label`: display name.
   - `frameworks`: psychological frameworks applied.
   - `tags`: mapping of tag identifiers to behavioral definitions.
   - `safetyTags`: array of tags that trigger the safety support screen.
   - `taggerPrompt`: prompt defining how to code messages.
   - `rubric`: scoring anchors and lens-specific index definitions.
   - `synthesisPrompt`: synthesis instructions adhering to SHARED_RULES.
   - `verifierPrompt`: audit prompt for fairness.
   - `synthesisSchema`: JSON Schema enforcing the required output structure.
2. Register the lens in `lenses/index.js`.
3. Add synthetic validation chats for your new lens in `evals/chats.js`.
