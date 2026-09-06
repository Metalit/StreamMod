#pragma once

#include "paper2_scotland2/shared/logger.hpp"

static constexpr auto logger = Paper::ConstLoggerContext(MOD_ID);

#include <chrono>

static inline uint64_t Time() {
    return std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::system_clock::now().time_since_epoch()).count();
}

#if __has_include("bsml/shared/BSML.hpp")
#define HAS_BSML
#endif
#if __has_include("camera-utils/shared/CamerasManager.hpp")
#define HAS_CAMERA_UTILS
#endif
