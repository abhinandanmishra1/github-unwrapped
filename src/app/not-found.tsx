import Link from 'next/link';
import { Notice } from '../components/Notice';

export default function NotFound() {
  return (
    <Notice title="There is nothing here" text="That page does not exist. The films start from a GitHub username.">
      <Link className="button" href="/">
        Enter a username
      </Link>
    </Notice>
  );
}
