import dotenv from "dotenv";
import { InferenceClient } from "@huggingface/inference";

dotenv.config();

const hfClient = new InferenceClient(process.env.HF_TOKEN);
const hfModel = process.env.HF_EMBEDDING_MODEL;

export const generateEmbedding = async (query) => {
  if (process.env.EMBEDDING_PROVIDER === "local") {
    let response;
    try {
      response = await fetch("http://127.0.0.1:8001/embed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: query }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      throw new Error("Local embedding service is unavailable at 127.0.0.1:8001", {
        cause: error,
      });
    }

    if (!response.ok) {
      throw new Error(`Local embedding service returned HTTP ${response.status}`);
    }
    const { embedding } = await response.json();
    if (
      !Array.isArray(embedding) ||
      embedding.length !== 384 ||
      !embedding.every(Number.isFinite)
    ) {
      throw new Error("Local embedding service must return a 384-value numeric vector");
    }
    return embedding;
  }

  return await hfClient.featureExtraction({
    model: hfModel,
    inputs: query,
  });
};
