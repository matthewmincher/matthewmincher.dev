export interface SocialLink {
  label: string;
  link: string;
}

const links: SocialLink[] = [
  { label: "Github", link: "https://github.com/matthewmincher" },
  { label: "Stack Overflow", link: "https://stackoverflow.com/users/590487/matt" },
  { label: "Pixelfed", link: "https://pixelfed.social/matthewmincher" },
  { label: "Instagram", link: "https://instagram.com/matthewmincher" },
  { label: "Bookwyrm", link: "https://bookwyrm.social/user/matthewmincher" },
  { label: "Goodreads", link: "https://www.goodreads.com/user/show/22574656-matthew" },
  { label: "Last.fm", link: "https://www.last.fm/user/matthewmincher" },
  { label: "Twitter", link: "https://twitter.com/matthewmincher" },
  { label: "Steam", link: "https://steamcommunity.com/id/hartshill/" },
];

export const profileUrl = (label: SocialLink["label"]) =>
  links.find((l) => l.label === label)!.link;

export default links;
