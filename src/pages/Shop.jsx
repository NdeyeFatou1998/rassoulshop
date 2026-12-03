/**
 * Page Shop — Boutique premium (même design que l'accueil)
 */

import { useSearchParams, Navigate } from "react-router-dom";
import FilterableProductGrid from "../components/sections/FilterableProductGrid";
import { BOITES_VIP_SLUG, COFFRETS_CATEGORY_SLUG } from "../constants/categories";

const COFFRETS_CATEGORY = COFFRETS_CATEGORY_SLUG;

export default function Shop() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get("category") || null;
  const initialSearch = searchParams.get("q") || "";

  if (initialCategory === COFFRETS_CATEGORY) {
    return <Navigate to="/coffrets" replace />;
  }

  if (initialCategory === BOITES_VIP_SLUG) {
    return <Navigate to="/shop" replace />;
  }

  return (
    <FilterableProductGrid
      limit={null}
      defaultCategory={initialCategory}
      defaultSearch={initialSearch}
      showFilters
      lightBackground
      premium
      showPageHeader
      pageTitle="Boutique"
      pageBreadcrumb="Accueil · Boutique"
      pageSubtitle="Explorez toute notre collection"
      showPromoCards={false}
    />
  );
}
