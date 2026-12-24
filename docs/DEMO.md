# How to show ScorePath

## Before the call

1. Install [Node.js 22 or later](https://nodejs.org) once.
2. Open the project folder and double-click `start-demo.bat` (Windows) or `start-demo.command` (Mac). On Linux, run `./start-demo.command` in a terminal.
3. The first start needs internet and takes a few minutes. Do it the day before.
4. Your browser opens the app. Keep the black window open while you present.

If a Mac blocks the file, open Terminal in the project folder and run `sh start-demo.command`.

If anything goes wrong, play `docs/scorepath-demo.webm`. It opens in Chrome, Edge or Firefox.

## The walkthrough (about three minutes)

| Do this | Say this |
|---|---|
| Choose **Try the demo**, then **I agree** | "Credit data is sensitive, so consent comes first. Withdrawing it deletes the reports." |
| Choose **Asha** | "She pays on time but is stuck at 684. The app found the same loan listed twice." |
| **What if?** Cash ₹40,000, applications 0, tick the error | "Three choices, one estimate: 803 to 816. It is a range because CIBIL does not publish its formula." |
| **My plan**, then **Build my plan** | "The best first step is free. Most apps would just say pay your cards." |
| Mark the card payment done | "It is dated to land before the bureau's next reporting date." |
| **Prepare the letter**, set a date over 30 days ago, tick the box, create it | "It writes the letter and tracks the 30-day limit. After that, ₹100 a day may be owed." |
| **My plan**, then **Simulate the next report** | "This is the part I care about most. The app checks its own estimate and says so if it missed." |
| **Home loan** | "Half a point on a ₹50 lakh loan is about ₹1,595 a month. This is where Sure Financial would take over." |

Withdraw consent or choose another borrower in **Privacy** to start again.

## Questions to expect

**Is this a real CIBIL score?** No. The bureau score is the starting point, and we estimate only the change.

**How accurate is it?** Not proven yet. The data is made up and the next report is simulated. Proving it needs real before-and-after reports, with consent.

**Why no machine learning?** There is no outcome data to learn from yet. Rules can be tested and explained.

**How would you connect a real bureau?** Through the `BureauProvider` interface in `apps/api/src/bureau.ts`, with a licensed partner.

**What was the hardest bug?** A property test showed that the payment splitter left small amounts unspent. The fix is in `packages/engine/src/allocate.ts`. Read it before the interview so that you can explain it.
