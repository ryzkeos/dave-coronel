import { useState, type ReactNode } from 'react';
import { Marquee } from './marquee';
import { Row } from './row';
import { format_text } from '../lib/text_case';

interface PageHeadProps {
  title: string;
  subtitle?: string;
  image_url?: string;
  actions?: ReactNode;
}

export function PageHead({ title, subtitle, image_url, actions }: PageHeadProps) {
  const [has_image_error, set_has_image_error] = useState(false);
  const show_image = Boolean(image_url) && !has_image_error;

  return (
    <div className="page_head">
      <div className="page_head_main">
        {image_url !== undefined && (
          <div className="page_head_media">
            {show_image ? (
              <img src={image_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => set_has_image_error(true)} />
            ) : (
              <span className="card_placeholder" aria-hidden="true">
                {title.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
        )}
        <div className="page_head_text">
          <h1 title={title}>
            <Marquee>{title}</Marquee>
          </h1>
          {subtitle && (
            <p className="page_subtitle" title={format_text(subtitle)}>
              <Marquee>{format_text(subtitle)}</Marquee>
            </p>
          )}
        </div>
      </div>
      {actions && (
        <Row justify="between" className="page_actions">
          {actions}
        </Row>
      )}
    </div>
  );
}
