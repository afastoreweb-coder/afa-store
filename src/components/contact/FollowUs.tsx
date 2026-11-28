import SocialIcon from '../SocialIcon'
import { SOCIAL_LINKS } from '../../data/contactDetails'
import { usePublicStoreContact } from '../../data/usePublicStoreContact'

export default function FollowUs() {
  const settings = usePublicStoreContact()
  const links = settings ? (settings.show_social_icons ? [
    {id:'facebook',label:'Facebook',url:settings.facebook_enabled ? settings.facebook_url : null},
    {id:'instagram',label:'Instagram',url:settings.instagram_enabled ? settings.instagram_url : null},
    {id:'tiktok',label:'TikTok',url:settings.tiktok_enabled ? settings.tiktok_url : null},
    {id:'youtube',label:'YouTube',url:settings.youtube_enabled ? settings.youtube_url : null},
  ].filter((x): x is {id:'facebook'|'instagram'|'tiktok'|'youtube';label:string;url:string} => !!x.url) : []) : SOCIAL_LINKS
  return (
    <section className="ct-follow" aria-labelledby="ct-follow-title">
      <h2 id="ct-follow-title" className="ct-follow-title">
        Follow Us
      </h2>
      <ul className="ct-social-list">
        {links.map(({ id, label, url }) => (
          <li key={id}>
            <a className="ct-social" href={url} target="_blank" rel="noopener noreferrer" aria-label={`AFA Store on ${label} (opens in a new tab)`}>
              <span className="ct-social-icon">
                <SocialIcon id={id} size={30} />
              </span>
              <span className="ct-social-label">{label}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
