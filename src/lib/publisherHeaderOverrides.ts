export const DAINIK_JAIHIND_PUBLISHER_ID = "3d42f265-4a67-4a83-bba9-4a33216679b4";

/**
 * Dainik Jaihind's uploaded inside SVG is 918.7 x 117.6 viewBox units.
 * At the editor's 909pt header width, preserving its aspect ratio needs
 * about 116.36pt instead of the platform's normal 54pt folio strip.
 */
export const DAINIK_JAIHIND_INSIDE_HEADER_HEIGHT_PT = 116.36;

export const getPublisherInsideHeaderHeightOverride = (publisherId?: string | null): number | undefined =>
  publisherId === DAINIK_JAIHIND_PUBLISHER_ID ? DAINIK_JAIHIND_INSIDE_HEADER_HEIGHT_PT : undefined;
