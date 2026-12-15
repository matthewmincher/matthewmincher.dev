export interface CvVersion {
  url: string;
  title: string;
  pdfUrl: string;
}

export const cvVersions: CvVersion[] = [
  {
    url: "/cv/",
    title: "Full Stack",
    pdfUrl: "https://assets.matthewmincher.dev/matthewmincher-cv.pdf",
  },
  {
    url: "/cv/backend/",
    title: "Backend Focus",
    pdfUrl: "https://assets.matthewmincher.dev/matthewmincher-cv-backend.pdf",
  },
  {
    url: "/cv/frontend/",
    title: "Frontend Focus",
    pdfUrl: "https://assets.matthewmincher.dev/matthewmincher-cv-frontend.pdf",
  },
];

export const personalStatement = [
  "A conscientious developer with over 10 years experience. During a multi-faceted role with Code Fanatics, responsible for the entire development lifecycle ranging from strategy, ideation, development, testing, and support (incident management and helpdesk)",
  "Possesses strong time management skills with the ability to efficiently handle multiple tasks or priorities. Has a proven track record of ably implementing new technologies as required to complete projects.",
];

export interface SkillGroup {
  name: string;
  skills: string[];
}

export const skills = {
  platform: {
    name: "Platform",
    skills: [
      "Linux (Ubuntu) server management",
      "MySQL (Percona Server) management & optimisation",
      "Docker",
      "AWS (S3/SES/SQS)",
      "Bash scripting",
    ],
  },
  backend: {
    name: "Backend",
    skills: ["PHP (OO + MVC)", "MySQL", "NodeJS", "Redis", "Apache Solr"],
  },
  mobile: {
    name: "Mobile",
    skills: [
      "Cross Platform (Apache Cordova)",
      "Native iOS (Swift / Objective C)",
      "Native Android (Java)",
      "App Store guidelines and submission (Apple, Google, Amazon)",
    ],
  },
  frontend: {
    name: "Frontend",
    skills: ["HTML/CSS", "Javascript", "jQuery", "Wordpress", "Gatsby"],
  },
} satisfies Record<string, SkillGroup>;

export const education = [
  { place: "University of Chester, 2007 - 2010", result: "BSc Computer Science - first-class honors" },
  { place: "St Joseph's College, 2005 - 2007", result: "A-Levels AABB" },
  { place: "St Joseph's College, 2003 - 2005", result: "GCSEs 5A* 5A" },
];

export const codeFanatics = {
  heading: "Code Fanatics, 2011 - 2021",
  roles: ["Technical Director - 2014", "Developer - 2011"],
  summary:
    "Working as part of a small team to develop multiplayer cross-platform online games, projects were also undertaken for external companies. Personal focus was the backend API and client architecture.",
};

export const forge = {
  heading: "Forge Holiday Group, 2022 - Present",
  roles: ["AI Engineering Lead - 2026", "Lead Developer - 2022"],
};

export const gangsterParadiseLink = {
  href: "https://www.gangsterparadiseapp.com",
  label: "https://www.gangsterparadiseapp.com",
};
