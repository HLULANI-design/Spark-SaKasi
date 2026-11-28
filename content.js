const routes = {
  dev: {
    name: "eKasi Dev Route", description: "Web Development · Turn ideas into things that work.",
    modules: [
      { title: "The web, decoded", time: "35 mins reading & build", icon: "⌘", scenario: "Your team needs a simple page announcing a community event. It should have a clear title, a short description and a link to register.", tip: "Start with meaningful HTML: structure comes before styling.", question: "Which first step makes the page easiest for people and assistive technology to understand?", choices: ["Use a heading, paragraph and descriptive link", "Put all the text inside one image", "Use empty elements to create spacing"], answer: 0 },
      { title: "Make it look good", time: "45 mins design & build", icon: "◈", scenario: "Your event page looks good on a laptop, but the text spills off a phone screen.", tip: "Build for small screens first, then adapt the layout as space grows.", question: "What is the best way to make the layout work on different screens?", choices: ["Give every element a fixed 1200px width", "Use flexible widths and a media query", "Hide the content on phones"], answer: 1 },
      { title: "Make it interactive", time: "1 hr focus sprint", icon: "⌁", scenario: "A visitor clicks Register, but the form gives no feedback when the email field is empty.", tip: "Validate input and give people a clear next action.", question: "What should your JavaScript do when the email is missing?", choices: ["Submit the empty form silently", "Delete the form", "Show an accessible error asking for an email"], answer: 2 },
      { title: "Ship with confidence", time: "1 hr 15 mins sprint", icon: "↗", scenario: "Your page is ready to share with a client. A teammate notices that one registration link leads nowhere.", tip: "Test the main user journey before sharing your work.", question: "What should you do before sending the page?", choices: ["Test and fix the link, then check the journey again", "Send it and hope nobody clicks", "Remove all links without telling the team"], answer: 0 }
    ]
  },
  digital: {
    name: "Digital Hustle Route", description: "Digital Skills & Workplace Operations · Get work done with confidence.",
    modules: [
      { title: "Communicate clearly", time: "30 mins reading & practice", icon: "✉", scenario: "Your manager asks for an update on a task that will be late because you need a missing file.", tip: "Share the status, the blocker and the next step early.", question: "Which update is most useful?", choices: ["Say nothing until the deadline passes", "Share what is done, explain the blocker and ask for the file", "Send a message with only 'urgent'"], answer: 1 },
      { title: "Work smarter", time: "40 mins hands-on", icon: "▦", scenario: "You receive a spreadsheet of customer orders and need to find the incomplete ones quickly.", tip: "Keep the original data intact and use filters to focus your view.", question: "What is the best first move?", choices: ["Delete every completed order", "Use a filter on the order status column", "Manually retype the entire sheet"], answer: 1 },
      { title: "Stay secure", time: "35 mins practice", icon: "◇", scenario: "An unexpected email asks you to sign in urgently through a link to avoid losing access.", tip: "Verify unusual requests through a trusted channel, not the message itself.", question: "What should you do?", choices: ["Click the link immediately", "Share your password with a colleague", "Report it and check through your usual official sign-in"], answer: 2 },
      { title: "Own the workflow", time: "1 hr focus sprint", icon: "✓", scenario: "Two teammates need your input on tasks due today, and you cannot finish both at once.", tip: "Clarify priority and communicate realistic timing.", question: "What is the strongest response?", choices: ["Ask about priorities and agree on a delivery plan", "Ignore both requests", "Promise both without checking your capacity"], answer: 0 }
    ]
  },
  venture: {
    name: "Kasi Venture Route", description: "Entrepreneurship · Build a business that solves real problems.",
    modules: [
      { title: "Find the problem", time: "30 mins discovery", icon: "◎", scenario: "You have an idea for a local delivery service, but you are not sure what customers actually need.", tip: "Ask open questions about real experiences before pitching your idea.", question: "What should you do first?", choices: ["Buy a fleet immediately", "Speak to potential customers about their challenges", "Assume everyone wants the same thing"], answer: 1 },
      { title: "Know your numbers", time: "45 mins planning", icon: "R", scenario: "A product costs R40 to make and you plan to sell it for R50. Delivery and packaging cost another R15.", tip: "Include all costs when checking whether a sale makes money.", question: "What is the result on each sale?", choices: ["R10 profit", "R5 loss", "R15 profit"], answer: 1 },
      { title: "Tell your story", time: "40 mins practice", icon: "✦", scenario: "A potential customer asks why they should choose your service over another option.", tip: "Connect a clear benefit to a specific customer need.", question: "Which pitch is strongest?", choices: ["We offer everything to everyone", "We are the best, just because", "We save local shoppers time with reliable same-day delivery"], answer: 2 },
      { title: "Launch and learn", time: "1 hr focus sprint", icon: "↗", scenario: "You are ready to launch, but have a limited budget and have not yet tested demand.", tip: "Run a small test, measure the response and improve.", question: "What is the smartest next step?", choices: ["Test with a small group and collect feedback", "Spend the whole budget on stock", "Wait until the idea is perfect without talking to anyone"], answer: 0 }
    ]
  }
};

module.exports = routes;
