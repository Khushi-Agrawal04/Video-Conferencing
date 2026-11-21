/**
 * AI Meeting Summary Service
 * Supports Google Gemini, OpenAI, and Anthropic with automatic fallback & strict JSON validation.
 */

const SYSTEM_INSTRUCTION = `You are an expert AI meeting summarizer for RoomVerse.
Given a raw transcript of a meeting with speakers and timestamps, create an accurate, structured summary.

CRITICAL RULES:
1. ONLY use information explicitly stated in the transcript.
2. DO NOT invent, hallucinate, or assume any facts, names, decisions, or dates not mentioned.
3. If no decisions were made, return an empty array [] or ["No formal decisions were recorded."].
4. For action items, assign the owner if explicitly stated, otherwise use "Unassigned". If due date is mentioned, include it, otherwise null.
5. Return ONLY a valid JSON object matching the exact schema below, with no markdown code blocks or surrounding text.

JSON Schema:
{
  "title": "A concise 3-7 word title reflecting the actual meeting topics",
  "overview": "A clear 2-4 sentence summary of what was discussed and the main focus of the meeting",
  "keyPoints": ["Key discussion point 1", "Key discussion point 2"],
  "decisions": ["Decision 1", "Decision 2"],
  "actionItems": [
    { "task": "Action item description", "owner": "Name or Unassigned", "due": "Date/Time or null" }
  ],
  "nextSteps": ["Next step 1", "Next step 2"]
}`;

/**
 * Format transcript array to string
 */
export const formatTranscriptText = (transcript = []) => {
    if (!Array.isArray(transcript) || transcript.length === 0) return "";
    return transcript
        .map((t) => {
            const time = t.timestamp ? new Date(t.timestamp).toLocaleTimeString() : "";
            return `[${time}] ${t.speaker || "Participant"}: ${t.text}`;
        })
        .join("\n");
};

/**
 * Clean and parse LLM response into strict JSON
 */
const sanitizeAndParseJSON = (rawText) => {
    if (!rawText) throw new Error("Empty response from AI model");

    let cleaned = rawText.trim();
    // Strip markdown code fences if model wrapped in ```json ... ```
    if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    }

    const parsed = JSON.parse(cleaned);

    return {
        title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "RoomVerse Meeting Summary",
        overview: typeof parsed.overview === "string" ? parsed.overview.trim() : "Meeting summary generated.",
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.filter(Boolean) : [],
        decisions: Array.isArray(parsed.decisions) ? parsed.decisions.filter(Boolean) : [],
        actionItems: Array.isArray(parsed.actionItems)
            ? parsed.actionItems.map((item) => ({
                  task: item.task || "Follow up on discussion",
                  owner: item.owner || "Unassigned",
                  due: item.due || null
              }))
            : [],
        nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps.filter(Boolean) : []
    };
};

/**
 * Call Google Gemini API with automatic model fallback on high demand
 */
const callGemini = async (transcriptText, apiKey, preferredModel = "gemini-3.5-flash") => {
    const candidateModels = Array.from(new Set([preferredModel, "gemini-3.5-flash", "gemini-3.8-flash", "gemini-flash-latest"]));
    const prompt = `${SYSTEM_INSTRUCTION}\n\nHere is the meeting transcript:\n"""\n${transcriptText}\n"""`;

    let lastError = null;

    for (const model of candidateModels) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 35000);

        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.2,
                        responseMimeType: "application/json"
                    }
                }),
                signal: controller.signal
            });

            clearTimeout(timeout);

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                const errMsg = errData.error?.message || response.statusText;
                lastError = new Error(`Gemini API error (${response.status}) on ${model}: ${errMsg}`);
                console.warn(`[GEMINI] ${model} returned ${response.status}. Trying next fallback if available...`);
                continue;
            }

            const data = await response.json();
            const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!candidateText) {
                lastError = new Error(`No text candidate returned from Gemini model ${model}`);
                continue;
            }

            return candidateText;
        } catch (err) {
            clearTimeout(timeout);
            lastError = err;
            console.warn(`[GEMINI] Request to ${model} failed (${err.message}). Trying fallback...`);
        }
    }

    throw lastError || new Error("Failed to generate summary from Gemini");
};

/**
 * Call OpenAI API
 */
const callOpenAI = async (transcriptText, apiKey, modelName = "gpt-4o-mini") => {
    const endpoint = "https://api.openai.com/v1/chat/completions";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35000);

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: modelName,
                temperature: 0.2,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: SYSTEM_INSTRUCTION },
                    { role: "user", content: `Meeting Transcript:\n"""\n${transcriptText}\n"""` }
                ]
            }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`OpenAI API error (${response.status}): ${errData.error?.message || response.statusText}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content;
    } catch (err) {
        clearTimeout(timeout);
        throw err;
    }
};

/**
 * Call Anthropic Claude API
 */
const callAnthropic = async (transcriptText, apiKey, modelName = "claude-3-5-haiku-20241022") => {
    const endpoint = "https://api.anthropic.com/v1/messages";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35000);

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": apiKey,
                "anthropic-version": "2023-06-01"
            },
            body: JSON.stringify({
                model: modelName,
                max_tokens: 2000,
                temperature: 0.2,
                system: SYSTEM_INSTRUCTION,
                messages: [
                    { role: "user", content: `Meeting Transcript:\n"""\n${transcriptText}\n"""` }
                ]
            }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Anthropic API error (${response.status}): ${errData.error?.message || response.statusText}`);
        }

        const data = await response.json();
        return data.content?.[0]?.text;
    } catch (err) {
        clearTimeout(timeout);
        throw err;
    }
};

/**
 * Generate meeting summary
 * @param {Array|string} transcript
 * @param {Object} options
 * @returns {Promise<Object>} Formatted summary object
 */
export const generateSummary = async (transcript, options = {}) => {
    const transcriptText = Array.isArray(transcript)
        ? formatTranscriptText(transcript)
        : String(transcript || "").trim();

    // Check minimum length (< 25 words is insufficient)
    const words = transcriptText.split(/\s+/).filter(Boolean);
    if (words.length < 25) {
        return {
            title: options.meetingTitle || "Short Meeting",
            overview: "Not enough conversation was recorded during this meeting to generate an AI summary (fewer than 25 words spoken).",
            keyPoints: [],
            decisions: [],
            actionItems: [],
            nextSteps: []
        };
    }

    // Limit oversized transcripts to ~25,000 words to respect model token windows
    let processedTranscript = transcriptText;
    if (words.length > 25000) {
        processedTranscript = words.slice(0, 25000).join(" ") + "\n...[Transcript truncated due to length]...";
    }

    const provider = (process.env.SUMMARY_PROVIDER || "gemini").toLowerCase();
    const model = process.env.SUMMARY_MODEL || (provider === "openai" ? "gpt-4o-mini" : provider === "anthropic" ? "claude-3-5-haiku-20241022" : "gemini-3.5-flash");

    let apiKey = "";
    if (provider === "gemini") apiKey = process.env.GEMINI_API_KEY;
    else if (provider === "openai") apiKey = process.env.OPENAI_API_KEY;
    else if (provider === "anthropic") apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
        throw new Error(`AI Summary provider "${provider}" requires an API key in .env (e.g. GEMINI_API_KEY).`);
    }

    // Primary attempt + 1 retry on malformed JSON
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            let rawResult = "";
            if (provider === "gemini") {
                rawResult = await callGemini(processedTranscript, apiKey, model);
            } else if (provider === "openai") {
                rawResult = await callOpenAI(processedTranscript, apiKey, model);
            } else if (provider === "anthropic") {
                rawResult = await callAnthropic(processedTranscript, apiKey, model);
            } else {
                throw new Error(`Unsupported AI summary provider: ${provider}`);
            }

            return sanitizeAndParseJSON(rawResult);
        } catch (err) {
            console.error(`[SUMMARY SERVICE] Attempt ${attempt} failed:`, err.message || err);
            if (attempt === 2) {
                throw err;
            }
        }
    }
};

