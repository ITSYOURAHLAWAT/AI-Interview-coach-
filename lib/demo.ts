import { type Config, type Question, type Feedback } from "./domain";

const technical = [
  ["How would you explain the core responsibilities of a ROLE to a new teammate?", "Core concepts", "Responsibilities", "Practical examples", "Trade-offs"],
  ["Describe a difficult problem you might encounter as a ROLE and how you would diagnose it.", "Problem solving", "Identify symptoms", "Investigate causes", "Validate a fix"],
  ["How do you decide whether a solution is reliable enough to ship?", "Quality", "Define requirements", "Test realistic cases", "Monitor outcomes"],
  ["Explain a trade-off between performance and maintainability in your work.", "Trade-offs", "Identify alternatives", "Compare costs", "Justify choice"],
  ["How would you handle unexpected input in a production workflow?", "Reliability", "Validate inputs", "Handle errors", "Communicate failures"],
  ["How do you prioritize improvements to an existing solution?", "Prioritization", "Assess impact", "Estimate effort", "Measure results"],
  ["Describe a useful testing strategy for a new feature.", "Testing", "Unit tests", "Integration tests", "Edge cases"],
  ["How would you explain a technical decision to a nontechnical stakeholder?", "Communication", "Audience needs", "Plain language", "Business impact"],
  ["How do you measure the effectiveness of a change?", "Measurement", "Baseline", "Success metrics", "Review results"],
  ["What would you consider when scaling a solution to ten times its current demand?", "Scalability", "Identify bottlenecks", "Capacity planning", "Trade-offs"]
];
const behavioral = [
  ["Tell me about a time you resolved a disagreement with a teammate.", "Collaboration", "Situation and stakes", "Actions taken", "Outcome and learning"],
  ["Describe a time you had to learn a new skill quickly.", "Adaptability", "Learning goal", "Approach", "Measurable result"],
  ["Tell me about a mistake and how you handled it.", "Accountability", "Own the mistake", "Corrective action", "Lesson learned"],
  ["Describe a time you managed competing priorities.", "Prioritization", "Competing demands", "Decision process", "Outcome"],
  ["Tell me about a project where you influenced others.", "Influence", "Context", "Communication", "Result"],
  ["Describe a time you received difficult feedback.", "Feedback", "Initial response", "Changes made", "Outcome"],
  ["Tell me about a time you helped a teammate succeed.", "Teamwork", "Need identified", "Support provided", "Impact"],
  ["Describe a time you worked with an ambiguous goal.", "Ambiguity", "Clarify goal", "Actions", "Result"],
  ["Tell me about a time you missed a deadline.", "Planning", "Context", "Communication", "Prevention"],
  ["Describe an achievement you are proud of.", "Impact", "Challenge", "Contribution", "Outcome"]
];
const design = [
  ["Design a URL shortening service. How would you approach it?", "Architecture"],
  ["Design a notification service for multiple delivery channels.", "Messaging"],
  ["Design a rate-limited public API for a growing product.", "Capacity"],
  ["Design a file upload and retrieval service.", "Storage"],
  ["Design a real-time chat application.", "Real-time systems"],
  ["Design a searchable product catalog.", "Search"],
  ["Design a background job processing service.", "Queues"],
  ["Design a dashboard for streaming metrics.", "Observability"],
  ["Design a scheduling service for appointments.", "Consistency"],
  ["Design a content feed for a social application.", "Distribution"]
];
const coding=[
  ["Explain how you would detect a cycle in a linked list. Discuss complexity.","Linked lists"],
  ["How would you find two numbers that sum to a target? Compare approaches.","Hash maps"],
  ["Explain a binary search implementation and its boundary cases.","Binary search"],
  ["How would you merge overlapping intervals?","Sorting"],
  ["Explain how a stack can validate balanced brackets.","Stacks"],
  ["How would you traverse a binary tree breadth first?","Trees"],
  ["Describe a strategy for finding the longest substring without repeats.","Sliding window"],
  ["How would you implement an LRU cache?","Data structures"],
  ["Explain when dynamic programming helps solve a problem.","Dynamic programming"],
  ["How would you detect a cycle in a directed graph?","Graphs"]
];
export function demoQuestions(config: Config): Question[] {
  if(config.type==="Coding") return coding.slice(0,config.count).map(([text,topic])=>({
    text,topic,expectedPoints:["Explain the algorithm","Analyze time and space complexity","Discuss edge cases"]
  }));
  if(config.type === "System Design") return design.slice(0,config.count).map(([text,topic])=>({
    text, topic, expectedPoints:["Clarify requirements and scale","Describe components and data flow","Discuss trade-offs and failure handling"]
  }));
  const bank = config.type === "Technical" ? technical : behavioral;
  return bank.slice(0,config.count).map(([text,topic,...points])=>({
    text: text.replaceAll("ROLE",config.role), topic, expectedPoints:points
  }));
}
export function demoFeedback(answer: string, question: Question): Feedback {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const lower = answer.toLowerCase();
  const hits = question.expectedPoints.filter(p=>p.toLowerCase().split(/\W+/).some(w=>w.length>4 && lower.includes(w))).length;
  const accuracy = Math.min(90, 25 + hits*15 + Math.min(15, Math.floor(words/5)));
  const clarity = Math.min(90, 35 + Math.min(words,45));
  const depth = Math.min(90, 20 + hits*15 + Math.min(20, Math.floor(words/4)));
  const structure = Math.min(90, 30 + (/[.!?]/.test(answer)?15:0) + (words>35?20:0));
  return {
    criteria:{accuracy,clarity,depth,structure},
    strengths:[words>25?"Your answer provides useful context.":"You provided a starting point for the discussion."],
    weaknesses:[hits<2?"Some expected concepts may need more explanation.":"The answer could make trade-offs and outcomes more explicit."],
    suggestions:["Organize your answer into a clear opening, explanation and example.","Review the suggested points and connect them to a concrete example."],
    suggestedPoints:question.expectedPoints
  };
}
