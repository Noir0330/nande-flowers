import Link from "next/link";
import { websiteCopy } from "../data/copy";
import { footerGroups } from "../data/home";
import { NewsletterForm } from "./NewsletterForm";

export function WebsiteFooter() {
  return (
    <footer
      id="shopify-section-sections--31224625103231__footer"
      className="shopify-section shopify-section-group-footer-group shopify-section--footer"
    >
      <div className="footer color-scheme color-scheme--scheme-2 color-scheme--bg-54922f2e920ba8346f6dc0fba343d673">
        <div className="container">
          <div className="footer__inner">
            <div className="footer__block-list">
              <div className="footer__block footer__block--newsletter">
                <div className="v-stack gap-4 sm:gap-5">
                  <p className="h6">{websiteCopy.newsletter.title}</p>
                  <div className="prose text-subdued">
                    <p>{websiteCopy.newsletter.description}</p>
                  </div>
                  <NewsletterForm />
                </div>
              </div>
              {footerGroups.map((group) => (
                <div key={group.title} className="footer__block footer__block--links">
                  <div className="v-stack gap-4 sm:gap-5">
                    <p className="h6">{group.title}</p>
                    <ul className="v-stack gap-2.5 unstyled-list">
                      {group.links.map((link) => (
                        <li key={link.href}>
                          <Link prefetch={false} href={link.href} className="link-faded">
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
              <div className="footer__block footer__block--text">
                <div className="v-stack gap-4 sm:gap-5">
                  <p className="h6">{websiteCopy.collections.title}</p>
                  <div className="prose text-subdued">
                    <p>
                      <Link prefetch={false} href="/collections/all">
                        {websiteCopy.collections.exploreAll}
                      </Link>
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="footer__aside">
              <p className="heading text-subdued text-xxs">
                © 2026 - {websiteCopy.header.brandName}
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
