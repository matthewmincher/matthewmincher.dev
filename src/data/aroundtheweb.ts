interface SocialLink {
  link: string;
  label: string;
  icon: string;
  handle?: string;
}

interface ContactData {
  professional: SocialLink[];
  personal: SocialLink[];
}

const data: ContactData = {
  professional: [
    {
      link: "https://github.com/matthewmincher",
      label: "Github",
      icon: "simple-icons:github",
      handle: "matthewmincher",
    },
    {
      link: "https://www.linkedin.com/in/matthewmincher/",
      label: "LinkedIn",
      icon: "simple-icons:linkedin",
      handle: "matthewmincher",
    },
  ],
  personal: [
    {
      link: "https://x.com/matthewmincher",
      label: "X",
      icon: "simple-icons:x",
      handle: "@matthewmincher",
    },
    {
      link: "https://instagram.com/matthewmincher",
      label: "Instagram",
      icon: "simple-icons:instagram",
      handle: "matthewmincher",
    },
    {
      link: "https://pixelfed.social/matthewmincher",
      label: "Pixelfed",
      icon: "simple-icons:pixelfed",
      handle: "@matthewmincher@pixelfed.social",
    },
    {
      link: "https://www.last.fm/user/matthewmincher",
      label: "Last.fm",
      icon: "simple-icons:lastdotfm",
      handle: "matthewmincher",
    },
    {
      link: "https://bookwyrm.social/user/matthewmincher",
      label: "BookWyrm",
      icon: "fa6-solid:book-open",
      handle: "@matthewmincher@bookwyrm.social",
    },
    {
      link: "https://www.goodreads.com/user/show/22574656-matthew",
      label: "Goodreads",
      icon: "simple-icons:goodreads",
    },
    {
      link: "https://steamcommunity.com/id/hartshill/",
      label: "Steam",
      icon: "simple-icons:steam",
      handle: "hartshill",
    },
    {
      link: "https://stackoverflow.com/users/590487/matt",
      label: "Stack Overflow",
      icon: "simple-icons:stackoverflow",
      handle: "matt",
    },
  ],
};

export default data;
