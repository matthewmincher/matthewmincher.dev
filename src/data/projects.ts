import type { ImageMetadata } from "astro";
import departureBoard from "../images/projects/departure-board.png";
import homeClimate from "../images/projects/home-climate.png";

export interface Project {
  title: string;
  description: string;
  href: string;
  screenshot: ImageMetadata;
}

const projects: Project[] = [
  {
    title: "Departure Board",
    description:
      "Live trains on the North Wales Coast Line, drawn like the dot-matrix departure boards at UK stations.",
    href: "/projects/trains/",
    screenshot: departureBoard,
  },
  {
    title: "Home Climate",
    description:
      "Live temperature and humidity monitoring across the house using Home Assistant sensors and InfluxDB.",
    href: "/projects/home-climate/",
    screenshot: homeClimate,
  },
];

export default projects;
