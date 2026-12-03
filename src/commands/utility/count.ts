import {
  ChannelType,
  ForumChannel,
  MessageFlags,
  SlashCommandBuilder,
  TextChannel,
  ThreadChannel,
  VoiceChannel,
} from "discord.js";
import type {
  Channel,
  ChatInputCommandInteraction,
  Guild,
  GuildMessageManager,
} from "discord.js";

export default {
  data: new SlashCommandBuilder()
    .setName("count")
    .setDescription("Counts the number of messages in a channel."),
  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.reply({
      content: "Started counting.",
      flags: MessageFlags.Ephemeral,
    });
    const guild = interaction.guild;
    const channel = await guild?.channels.fetch("1473204680287850689");
    // if (channel instanceof TextChannel) {
    // 	const num = await fetchMessages(channel.messages, []);
    // 	console.log(num);
    // }
    await countMessages((channel as TextChannel).messages);
  },
};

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
        await new Promise((resolve) => setTimeout(resolve, 40)); // Discord rate limit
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
