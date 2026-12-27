"""Provider Factory & Model Strategy Registry.

Only Google Gemini is exposed as a selectable model.
"""

import logging
from typing import Dict, List, Optional, Any
from config import settings
from providers.base import BaseProvider
from providers.gemini_provider import GeminiProvider
from providers.ollama_provider import OllamaProvider
from providers.coarena_provider import CoarenaProvider
from providers.nvidia_provider import NvidiaProvider
from services.gemini_config import gemini_display_name

logger = logging.getLogger("cambo.providers.factory")


class ProviderFactory:
    def __init__(self):
        self._registry: Dict[str, BaseProvider] = {}
        self._init_defaults()

    def _init_defaults(self):
        """Initializes default built-in providers."""
        self._registry["gemini"] = GeminiProvider()
        self._registry["coarena"] = CoarenaProvider()
        self._registry["nvidia"] = NvidiaProvider()

        self._registry["ollama"] = OllamaProvider(
            base_url=settings.ollama_base_url,
            default_model=settings.ollama_model,
            provider_name="ollama",
        )

        self._registry["ollama-cloud"] = OllamaProvider(
            base_url=settings.ollama_cloud_base_url,
            default_model=settings.ollama_cloud_model,
            api_key=settings.ollama_api_key,
            provider_name="ollama-cloud",
        )

    def get(self, provider_name: Optional[str] = None, model: Optional[str] = None) -> BaseProvider:
        """Resolves the requested provider and model dynamically."""
        target = (provider_name or settings.default_provider or "gemini").strip()
        target_lower = target.lower()

        # 1. Google Gemini Provider
        if target_lower == "gemini":
            return self._registry.get("gemini") or GeminiProvider()
        if target_lower == "coarena":
            return self._registry["coarena"]
        if target_lower == "nvidia":
            return self._registry["nvidia"]

        # 2. Extract model name if compound syntax e.g. "ollama:gemma3:4b" or "ollama-cloud:minimax-m3:cloud"
        resolved_model = model
        is_cloud = False

        if ":" in target and not target.startswith("http"):
            parts = target.split(":", 1)
            prefix = parts[0].lower()
            if prefix in ("ollama", "local"):
                resolved_model = parts[1]
                is_cloud = ":cloud" in resolved_model or "cloud" in resolved_model
            elif prefix in ("ollama-cloud", "cloud"):
                resolved_model = parts[1]
                is_cloud = True
            elif parts[1].endswith(":cloud") or "cloud" in parts[0]:
                resolved_model = target
                is_cloud = True
            else:
                resolved_model = target
                is_cloud = ":cloud" in target

        # If model name passed directly like "gemma3:4b" or "deepseek-coder:6.7b"
        if not resolved_model and target_lower not in ("ollama", "ollama-cloud", "gemini"):
            resolved_model = target
            is_cloud = ":cloud" in resolved_model or "cloud" in resolved_model

        # Determine cloud vs local
        if target_lower == "ollama-cloud" or is_cloud or (resolved_model and (":cloud" in resolved_model or "cloud" in resolved_model)):
            effective_model = resolved_model or settings.ollama_cloud_model
            p_name = "ollama-cloud" if (target_lower == "ollama-cloud" and not model) else f"ollama-cloud:{effective_model}"
            return OllamaProvider(
                base_url=settings.ollama_cloud_base_url,
                default_model=effective_model,
                api_key=settings.ollama_api_key,
                provider_name=p_name,
            )

        if target_lower == "ollama" or resolved_model:
            effective_model = resolved_model or settings.ollama_model
            p_name = "ollama" if (target_lower == "ollama" and not model) else f"ollama:{effective_model}"
            return OllamaProvider(
                base_url=settings.ollama_base_url,
                default_model=effective_model,
                provider_name=p_name,
            )

        # 3. Check custom registered providers
        if target_lower in self._registry:
            return self._registry[target_lower]

        # Default fallback to Gemini
        return self._registry.get("gemini") or GeminiProvider()

    async def discover_all_models(self) -> List[Dict[str, Any]]:
        """Returns only the Google Gemini model."""
        gemini_configured = bool(settings.gemini_key_list)
        nvidia_configured = bool(settings.nvidia_api_key)
        return [
            {
                "id": "gemini",
                "provider": "gemini",
                "model": settings.gemini_model,
                "name": gemini_display_name(settings.gemini_model),
                "type": "cloud",
                "category": "Google Cloud",
                "badge": "Recommended · Multimodal" if gemini_configured else "API key required",
                "badge_color": "border-gold/50 bg-gold/15 text-gold",
                "size_formatted": "Cloud Hosted",
                "param_size": "1M Context",
                "description": "High-speed sovereign multimodal AI with deep Khmer NLP reasoning, image understanding, and live web research.",
                "tags": ["Khmer NLP", "Multimodal Vision", "Web Grounding", "Ultra Fast"],
                "recommended": True,
                "status": "online" if gemini_configured else "unconfigured",
            },
            {
                "id": "nvidia",
                "provider": "nvidia",
                "model": settings.nvidia_model,
                "name": f"NVIDIA {settings.nvidia_model.split('/')[-1] if '/' in settings.nvidia_model else settings.nvidia_model}",
                "type": "cloud",
                "category": "NVIDIA NIM",
                "badge": "NVIDIA NIM" if nvidia_configured else "API key required",
                "badge_color": "border-green-500/50 bg-green-500/15 text-green-500",
                "size_formatted": "Cloud Hosted",
                "param_size": "NIM",
                "description": "NVIDIA NIM-hosted model (OpenAI-compatible), suitable for reasoning and general chat.",
                "tags": ["NVIDIA", "NIM", "OpenAI-Compatible"],
                "recommended": False,
                "status": "online" if nvidia_configured else "unconfigured",
            },
        ]

    def register_custom_provider(self, name: str, provider: BaseProvider):
        """Allows runtime dynamic registration of custom AI engines."""
        self._registry[name.lower()] = provider

    def list_available(self) -> list[str]:
        """Returns a list of all registered provider IDs."""
        return list(self._registry.keys())


provider_factory = ProviderFactory()
