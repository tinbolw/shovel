import { REST, Routes } from "discord.js";
const commands = [];

// Construct and prepare an instance of the REST module
const rest = new REST().setToken(process.env.TOKEN!);

// and deploy your commands!
(async () => {
  try {
    console.log(`Started deleting application (/) commands.`);

    // The put method is used to fully refresh all commands in the guild with the current set
    const data = await rest.put(
      Routes.applicationGuildCommands(
        process.env.CLIENT_ID!,
        process.env.GUILD_ID!,
      ),
      { body: [] },
    );
    if (!Array.isArray(data)) {
      throw new Error("Expected Discord to return an array of commands.");
    }

    console.log(`Successfully deleted application (/) commands.`);
  } catch (error) {
    // And of course, make sure you catch and log any errors!
    console.error(error);
  }
})();
