package music.aloms.player;

import androidx.media3.common.C;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.audio.BaseAudioProcessor;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Six peaking filters for the decoded PCM stream. */
final class EqualizerProcessor extends BaseAudioProcessor {
    private static final int[] FREQUENCIES={60,150,400,1000,2400,15000};
    private volatile double[] requested=new double[6];
    private double[] applied;
    private double[] coefficients;
    private double[][] memory;
    private double headroom=1;
    private boolean flat=true;
    volatile boolean processing;

    void levels(double[] levels){requested=levels.clone();}

    @Override public AudioFormat onConfigure(AudioFormat input) throws UnhandledAudioFormatException {
        if(input.encoding!=C.ENCODING_PCM_16BIT)throw new UnhandledAudioFormatException(input);
        return input;
    }

    @Override public void onFlush(){
        int channels=Math.max(1,inputAudioFormat.channelCount);
        coefficients=new double[30];
        memory=new double[channels][12];
        applied=null;
        processing=false;
    }

    @Override public void onReset(){processing=false;}

    private void update(double[] levels){
        applied=levels;
        double max=0;
        flat=true;
        for(int i=0;i<6;i++){
            double gain=Math.max(-8,Math.min(8,levels[i]));
            if(FREQUENCIES[i]>=inputAudioFormat.sampleRate*.48)gain=0;
            max=Math.max(max,gain);
            flat&=gain==0;
            int k=i*5;
            if(gain==0){
                coefficients[k]=1;
                for(int j=1;j<5;j++)coefficients[k+j]=0;
                for(double[] channel : memory){channel[i*2]=0;channel[i*2+1]=0;}
                continue;
            }
            double a=Math.pow(10,gain/40);
            double omega=2*Math.PI*FREQUENCIES[i]/inputAudioFormat.sampleRate;
            double alpha=Math.sin(omega)/1.8;
            double a0=1+alpha/a;
            coefficients[k]=(1+alpha*a)/a0;
            coefficients[k+1]=-2*Math.cos(omega)/a0;
            coefficients[k+2]=(1-alpha*a)/a0;
            coefficients[k+3]=coefficients[k+1];
            coefficients[k+4]=(1-alpha/a)/a0;
        }
        headroom=Math.pow(10,-max/20);
    }

    @Override public void queueInput(ByteBuffer input){
        if(input.hasRemaining())processing=true;
        ByteBuffer output=replaceOutputBuffer(input.remaining()).order(ByteOrder.nativeOrder());
        if(applied!=requested)update(requested);
        if(flat){output.put(input).flip();return;}
        input.order(ByteOrder.nativeOrder());
        int channels=inputAudioFormat.channelCount;
        while(input.remaining()>=2*channels){
            for(int c=0;c<channels;c++){
                double x=input.getShort()*headroom;
                double[] state=memory[c];
                for(int i=0;i<6;i++){
                    int k=i*5,j=i*2;
                    double y=coefficients[k]*x+state[j];
                    state[j]=coefficients[k+1]*x-coefficients[k+3]*y+state[j+1];
                    state[j+1]=coefficients[k+2]*x-coefficients[k+4]*y;
                    x=y;
                }
                output.putShort((short)Math.round(Math.max(-32768,Math.min(32767,x))));
            }
        }
        input.position(input.limit());
        output.flip();
    }
}
