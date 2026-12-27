import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import { API_BASE } from "../../config/api";

export type AiProvider = "gemini" | string;

export interface ModelInfo {
  id: string; // e.g. "gemini"
  provider: string;
  model: string;
  name: string;
  type: "local" | "cloud";
  category?: string;
  badge?: string;
  badge_color?: string;
  size_formatted?: string;
  param_size?: string;
  description?: string;
  tags?: string[];
  recommended?: boolean;
  status?: string;
}

const STORAGE_PROVIDER_KEY = "cambo-provider";
const STORAGE_MODEL_KEY = "cambo-model";
const STORAGE_MODEL_ID_KEY = "cambo-model-id";

export const GEMINI_MODEL: ModelInfo = {
  id: "gemini",
  provider: "gemini",
  model: "gemini-4-hydrogen",
  name: "Google Gemini 4 Hydrogen",
  type: "cloud",
  category: "Google Cloud",
  badge: "Recommended · Ultra Fast",
  badge_color: "border-gold/50 bg-gold/15 text-gold",
  size_formatted: "Cloud Hosted",
  param_size: "1M Context",
  description: "Multimodal AI engine with high-precision Khmer natural language processing and live web citations.",
  tags: ["Khmer NLP", "Multimodal Vision", "Web Grounding", "Low Latency"],
  recommended: true,
};

export const NVIDIA_MODEL: ModelInfo = {
  id: "nvidia",
  provider: "nvidia",
  model: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  name: "NVIDIA Nemotron 3 Nano Omni",
  type: "cloud",
  category: "NVIDIA NIM",
  badge: "NVIDIA NIM",
  badge_color: "border-green-500/50 bg-green-500/15 text-green-500",
  size_formatted: "Cloud Hosted",
  param_size: "NIM",
  description: "NVIDIA NIM-hosted model for reasoning and general chat.",
  tags: ["NVIDIA", "NIM", "OpenAI-Compatible"],
  recommended: false,
};

export const DEFAULT_MODELS: ModelInfo[] = [GEMINI_MODEL, NVIDIA_MODEL];

function loadInitialSelection(): { provider: string; model: string; modelId: string } {
  try {
    const storedProvider = localStorage.getItem(STORAGE_PROVIDER_KEY);
    const storedModel = localStorage.getItem(STORAGE_MODEL_KEY);
    const storedModelId = localStorage.getItem(STORAGE_MODEL_ID_KEY);
    if (storedProvider && storedModelId) {
      return {
        provider: storedProvider,
        model: storedModel || storedModelId,
        modelId: storedModelId,
      };
    }
  } catch { /* noop */ }
  return { provider: GEMINI_MODEL.provider, model: GEMINI_MODEL.model, modelId: GEMINI_MODEL.id };
}

interface ProviderState {
  current: AiProvider;
  currentModel: string;
  selectedModelId: string;
  models: ModelInfo[];
  isLoadingModels: boolean;
}

const initial = loadInitialSelection();

const initialState: ProviderState = {
  current: initial.provider,
  currentModel: initial.model,
  selectedModelId: initial.modelId,
  models: DEFAULT_MODELS,
  isLoadingModels: false,
};

export const fetchModels = createAsyncThunk("provider/fetchModels", async () => {
  try {
    const res = await fetch(`${API_BASE}/api/models`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data as ModelInfo[];
      }
    }
  } catch {
    // fallback to defaults
  }
  return DEFAULT_MODELS;
});

const providerSlice = createSlice({
  name: "provider",
  initialState,
  reducers: {
    setProvider(state, action: PayloadAction<AiProvider>) {
      state.current = action.payload;
      try {
        localStorage.setItem(STORAGE_PROVIDER_KEY, action.payload);
      } catch { /* noop */ }
    },
    selectModel(state, action: PayloadAction<string | ModelInfo>) {
      let targetModel: ModelInfo | undefined;
      if (typeof action.payload === "string") {
        const id = action.payload;
        targetModel = state.models.find((m) => m.id === id || m.model === id);
        if (!targetModel && id === "gemini") {
          targetModel = GEMINI_MODEL;
        }
        if (!targetModel && id === "nvidia") {
          targetModel = NVIDIA_MODEL;
        }
      } else {
        targetModel = action.payload;
      }

      if (targetModel) {
        state.selectedModelId = targetModel.id;
        state.current = targetModel.provider;
        state.currentModel = targetModel.model;

        try {
          localStorage.setItem(STORAGE_MODEL_ID_KEY, targetModel.id);
          localStorage.setItem(STORAGE_PROVIDER_KEY, targetModel.provider);
          localStorage.setItem(STORAGE_MODEL_KEY, targetModel.model);
        } catch { /* noop */ }
      }
    },
    setModels(state, action: PayloadAction<ModelInfo[]>) {
      state.models = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchModels.pending, (state) => {
        state.isLoadingModels = true;
      })
      .addCase(fetchModels.fulfilled, (state, action) => {
        state.isLoadingModels = false;
        if (action.payload && action.payload.length > 0) {
          state.models = action.payload;
          // Keep the current selection only if it is present and configured;
          // otherwise fall back to the backend's recommended online model.
          const match = action.payload.find((m) => m.id === state.selectedModelId && m.status !== "unconfigured");
          if (match) {
            state.current = match.provider;
            state.currentModel = match.model;
            try {
              localStorage.setItem(STORAGE_PROVIDER_KEY, match.provider);
              localStorage.setItem(STORAGE_MODEL_KEY, match.model);
            } catch { /* noop */ }
          } else {
            // Preserve the user's explicit selection (from localStorage) instead of
            // overriding it with the backend's recommended model. Only fall back
            // when there is no stored selection.
            let hasStored = false;
            try {
              hasStored = !!localStorage.getItem(STORAGE_MODEL_ID_KEY);
            } catch { /* noop */ }
            if (!hasStored) {
              const preferred =
                action.payload.find((m) => m.recommended && m.status !== "unconfigured") ||
                action.payload.find((m) => m.status !== "unconfigured") ||
                action.payload[0];
              if (preferred) {
                state.selectedModelId = preferred.id;
                state.current = preferred.provider;
                state.currentModel = preferred.model;
                try {
                  localStorage.setItem(STORAGE_MODEL_ID_KEY, preferred.id);
                  localStorage.setItem(STORAGE_PROVIDER_KEY, preferred.provider);
                  localStorage.setItem(STORAGE_MODEL_KEY, preferred.model);
                } catch { /* noop */ }
              }
            }
          }
        }
      })
      .addCase(fetchModels.rejected, (state) => {
        state.isLoadingModels = false;
      });
  },
});

export const { setProvider, selectModel, setModels } = providerSlice.actions;
export default providerSlice.reducer;
