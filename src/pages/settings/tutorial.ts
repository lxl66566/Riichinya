/**
 * Usage tutorial shown on the settings page and in the README. The captions
 * live in the images themselves and are Chinese-only, so the step labels stay
 * Chinese to match what the pictures show.
 */
import step1 from '../../../docs/tutorial/01-create-session.jpg';
import step2 from '../../../docs/tutorial/02-riichi.jpg';
import step3 from '../../../docs/tutorial/03-meld-drag.jpg';
import step4 from '../../../docs/tutorial/04-apply-to-session.jpg';
import step5 from '../../../docs/tutorial/05-adjust-round.jpg';

interface TutorialStep {
  readonly id: string;
  readonly image: string;
  readonly summary: string;
  readonly title: string;
}

export const TUTORIAL_STEPS = [
  {
    id: 'create-session',
    image: step1,
    summary: '填写四位玩家名称',
    title: '新建对局',
  },
  {
    id: 'riichi',
    image: step2,
    summary: '谁立直，就点谁那一行的「立直」',
    title: '立直记分',
  },
  {
    id: 'meld',
    image: step3,
    summary: '拖动多选手牌，再点吃、碰或杠',
    title: '吃碰杠',
  },
  {
    id: 'apply',
    image: step4,
    summary: '选好场次与和了者后提交',
    title: '记入牌局',
  },
  {
    id: 'adjust',
    image: step5,
    summary: '手动改场风轮转、场风、局数、本场与亲家',
    title: '调整局况',
  },
] as const satisfies readonly TutorialStep[];

export type TutorialStepId = (typeof TUTORIAL_STEPS)[number]['id'];
