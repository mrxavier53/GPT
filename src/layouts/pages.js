export const information = {
  about: ["About Legendary Labs", "A browser collection of games, tools and experiments by LXT Studios.", [
    ["Inside the Labs", "Test your timing in Reflex Rush, turn a message into Ron runes, or format a JSON document. Each project opens on its own page, with controls designed for that particular task."],
    ["Finding a project", "Search by name or category in the library. Try “maze”, “color” or “developer”. Choose Games, Utilities or Tools to narrow the results. The tools collection also lets you mark favourites."],
    ["Your view", "Use the sun and moon switch to change the finish. Choose System to follow your device again. The Graphics menu on the homepage adjusts the artwork separately from the default quality for games."]
  ]],
  studio: ["About LXT Studios", "LXT Studios is the name behind Legendary Labs.", [
    ["Play and practice", "The arcade brings short reaction challenges, puzzles and longer survival runs together. Each game keeps its own visual style and controls."],
    ["Everyday tools", "The collection covers tasks from checking text and formatting data to choosing colours and resizing images. The standalone utilities include Ron Translator and ASCII Generator."],
    ["The artwork", "Prism is the interactive glass sculpture on the homepage. Golden pairs it with a moving brushed-metal surface. Classic presents the same collection with the original dark interface."]
  ]],
  contact: ["Contact & help", "Troubleshooting and guidance for reporting an issue with Legendary Labs.", [
    ["Reporting a problem", "No public support address is listed here. If you received the project directly, use the channel where it was shared with you. Include the page link, browser, device, steps and what you expected to happen."],
    ["Protect your information", "Use sample data to reproduce the problem. Remove private messages, passwords, tokens and identifying information from screenshots."],
    ["Graphics or sound", "Try Compatibility in Graphics if the artwork stutters, or Static for a still image. For sound, select Music on the homepage and check whether your browser tab is muted."]
  ]],
  terms: ["Terms of use", "Practical guidance for using Legendary Labs and its linked resources.", [
    ["Using the collection", "Use the games and utilities responsibly. Work with information and files you have permission to use. Keep copies of important originals before converting or editing them."],
    ["Check the results", "Outputs depend on your inputs, the tool and your browser. Check calculations and generated content before relying on them, particularly for financial, health or security decisions."],
    ["Other websites and materials", "External destinations have their own policies. Check the applicable licence and credits before reusing artwork, music, software or third-party content."]
  ]],
  privacy: ["Privacy information", "How browser storage, preferences and external destinations work in the Labs.", [
    ["On this device", "The homepage uses browser storage for appearance, audio and graphics choices. Individual projects may store settings, favourites and game records. Some projects cache files for offline use."],
    ["Your controls", "Choose System to clear the saved Golden appearance. Clearing site data in your browser can remove settings, offline copies and saved progress. Private browsing may discard them when the session ends."],
    ["Inputs and links", "Avoid entering confidential material into tools. Opening an external link sends a request to another website, which may handle information under its own privacy policy."]
  ]]
};
export const routes=["golden","classic",...Object.keys(information)];
