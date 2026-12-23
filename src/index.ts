#!/usr/bin/env node

import { Command } from "commander";
import { registerAuthCommands } from "./commands/auth.js";
import { registerDefaultsCommands } from "./commands/defaults.js";
import { registerTemplateCommands } from "./commands/template.js";
import { registerBrandCommands } from "./commands/brand.js";
import { registerPresetCommands } from "./commands/preset.js";
import { registerCarouselCommands } from "./commands/carousel.js";
import { registerImageCommands } from "./commands/image.js";
import { registerVideoCommands } from "./commands/video.js";
import { registerAudioCommands } from "./commands/audio.js";
import { registerMotionCommands } from "./commands/motion.js";
import { registerPostCommands } from "./commands/post.js";
import { registerSocialCommands } from "./commands/social.js";
import { registerScheduleCommands } from "./commands/schedule.js";
import { registerGenerateAndScheduleCommand } from "./commands/generate-and-schedule.js";
import { registerImportAndScheduleCommand } from "./commands/import-and-schedule.js";
import { registerMediaCommands } from "./commands/media.js";
import { registerV3Commands } from "./commands/v3.js";

const program = new Command();

program
  .name("postnitro")
  .description(
    "CLI for AI agents and scripts to generate and manage PostNitro content (carousels, images, videos, brands, scheduling) via the PostNitro Embed API.\n\n" +
      "Every command prints JSON on success (stdout, exit 0) or JSON on failure (stderr, exit 1) — safe to pipe and parse."
  )
  .version("1.8.0")
  .option("--api-key <key>", "PostNitro API key (falls back to POSTNITRO_API_KEY env var, then saved config)");

registerAuthCommands(program);
registerDefaultsCommands(program);
registerTemplateCommands(program);
registerMediaCommands(program);
registerBrandCommands(program);
registerPresetCommands(program);
registerCarouselCommands(program);
registerImageCommands(program);
registerVideoCommands(program);
registerPostCommands(program);
registerAudioCommands(program);
registerMotionCommands(program);
registerSocialCommands(program);
registerScheduleCommands(program);
registerGenerateAndScheduleCommand(program);
registerImportAndScheduleCommand(program);
registerV3Commands(program);

program.parseAsync(process.argv);
