import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import type {
  AnyThreadChannel,
  ChatInputCommandInteraction,
  FetchArchivedThreadOptions,
  GuildMessageManager,
  NewsChannel,
  TextChannel,
  ThreadOnlyChannel,
} from "discord.js";

const countableChannelTypes = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.GuildVoice,
  ChannelType.GuildStageVoice,
  ChannelType.PublicThread,
  ChannelType.PrivateThread,
  ChannelType.AnnouncementThread,
  ChannelType.GuildForum,
  ChannelType.GuildMedia,
] as const;

export default {
  data: new SlashCommandBuilder()
    .setName("count")
    .setDescription("Counts the number of messages in a channel.")
    .addChannelOption((option) =>
      option
        .setName("channel")
        .setDescription("The channel to count messages in.")
        .addChannelTypes(...countableChannelTypes)
        .setRequired(true),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const guild = interaction.guild;
    if (!guild) {
      await interaction.reply({
        content: "Choose a channel from a server to count its messages.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const selected = interaction.options.getChannel(
      "channel",
      true,
      countableChannelTypes,
    );
    await interaction.reply({
      content: "Started counting.",
      flags: MessageFlags.Ephemeral,
    });

    const channel = await guild.channels.fetch(selected.id);
    if (!channel || (!channel.isTextBased() && !channel.isThreadOnly())) {
      throw new Error(
        "The selected channel no longer has a countable message history.",
      );
    }

    let total = channel.isTextBased()
      ? await countMessages(channel.messages)
      : 0;
    if (
      channel.type === ChannelType.GuildText ||
      channel.type === ChannelType.GuildAnnouncement ||
      channel.isThreadOnly()
    ) {
      const active = await channel.threads.fetchActive();
      const threads = new Map(active.threads);
      await collectArchivedThreads(channel, threads);

      if (channel.type === ChannelType.GuildText) {
        const bot = guild.members.me;
        const canManageThreads =
          bot?.permissionsIn(channel).has(PermissionFlagsBits.ManageThreads) ??
          false;
        await collectArchivedThreads(channel, threads, {
          type: "private",
          fetchAll: canManageThreads,
        });
      }

      for (const thread of threads.values()) {
        total += await countMessages(thread.messages);
      }
    }

    console.log(`Counted ${total} messages in ${channel.name}.`);
  },
};

async function collectArchivedThreads(
  channel: TextChannel | NewsChannel | ThreadOnlyChannel,
  threads: Map<string, AnyThreadChannel>,
  options: FetchArchivedThreadOptions = {},
): Promise<void> {
  const joinedPrivate = options.type === "private" && !options.fetchAll;
  let before: string | undefined;

  for (;;) {
    const page = await channel.threads.fetchArchived({
      ...options,
      before,
      limit: 100,
    });
    for (const thread of page.threads.values()) {
      threads.set(thread.id, thread);
    }
    if (!page.hasMore) return;

    const last = page.threads.last();
    // Joined private archives are ordered by ID. The other archives use timestamps.
    const next = joinedPrivate ? last?.id : last?.archivedAt?.toISOString();
    if (!next || next === before) {
      throw new Error(
        `Could not advance the archived thread listing for ${channel.name}.`,
      );
    }
    before = next;
  }
}

async function countMessages(
  messageManager: GuildMessageManager,
  before?: string,
  progress = 0,
): Promise<number> {
  return await messageManager
    .fetch({ limit: 100, before: before })
    .then(async (messages) => {
      const status = `Counting ${messageManager.channel.name}: ${progress} messages so far...`;
      if (process.stdout.isTTY) {
        process.stdout.write(`\r${status}${messages.size === 0 ? "\n" : ""}`);
      }

      if (messages.size !== 0) {
        let earliest;
        for (const message of messages.values()) {
          earliest = message;
        }
        return (
          messages.size +
          (await countMessages(
            messageManager,
            earliest?.id,
            progress + messages.size,
          ))
        );
      } else {
        console.log(`Finished counting ${messageManager.channel.name}.`);
        return 0;
      }
    });
}
