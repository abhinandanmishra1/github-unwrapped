import { Notice } from '../components/Notice';

export default function NotFound() {
  return (
    <Notice title="There is nothing here" text="That page does not exist. The films start from a GitHub username.">
      <a className="button" href="/">
        Enter a username
      </a>
    </Notice>
  );
}
