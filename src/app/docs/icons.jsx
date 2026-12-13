import { FaRocket, FaUtensils, FaCog, FaBell, FaChartLine, FaTag, FaUsers, FaCreditCard, FaShoppingBag, FaUser, FaBook } from "react-icons/fa";

const ICONS = {
  rocket: FaRocket,
  utensils: FaUtensils,
  gear: FaCog,
  bell: FaBell,
  chart: FaChartLine,
  tag: FaTag,
  users: FaUsers,
  card: FaCreditCard,
  bag: FaShoppingBag,
  user: FaUser,
};

export function CategoryIcon({ name, ...props }) {
  const Icon = ICONS[name] || FaBook;
  return <Icon aria-hidden="true" {...props} />;
}
